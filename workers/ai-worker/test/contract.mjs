#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of emrearas.com.
 *
 * emrearas.com is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

/**
 * End-to-end contract suite for the AI worker.
 *
 * `src/index.ts` opens by describing the chat pipeline and calls its order
 * load-bearing. This file is that description made executable, in two parts.
 *
 * The first part is everything that is refused before a model is called: CORS
 * and preflight, path and method, the session gate, the size cap, validation,
 * the integrity check, and a worker that has no gateway to call. The second
 * part follows whole turns: the site context is read, the model answers as a
 * stream, the block is written before `done`, and the next message anchors in
 * it — along with the ways a turn ends without an answer.
 *
 * It runs against `wrangler dev` over the real source — the same runtime, the
 * same bundling, a real D1 — because the behaviours under test live between
 * the worker and the runtime (what an upload does to a request that is refused
 * early, which headers an error keeps, when a block is on record), and no unit
 * test sees those.
 *
 * It is local and it stays local. The worker starts on an environment the
 * suite writes itself (`--env-file`, which also keeps a developer's .dev.vars
 * and .env out) and on a database of its own (`--persist-to`). In the first
 * part it has no gateway token, so no turn can reach a model. In the second
 * its gateway and its site are a server this file starts on 127.0.0.1: a fake
 * that speaks the model's streaming protocol and serves the context files.
 * The suite signs its own session tokens with a key it generates, so nothing
 * asks Turnstile either. No request, the suite's or the worker's, leaves the
 * machine.
 *
 * Sections follow the pipeline, so a failure names the stage that broke.
 *
 * Usage:
 *   npm run test:contract                             # spawns wrangler, tears it down
 *   TEST_AI_WORKER_PORT=8799 npm run test:contract    # the worker on another port
 *   TEST_AI_UPSTREAM_PORT=8798 npm run test:contract  # the fake on another port
 */

import { spawn, spawnSync } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WRANGLER = path.join(ROOT, 'node_modules', '.bin', 'wrangler');
// 8791 is `npm run dev`; the suite keeps off it so both can be up at once.
const PORT = Number(process.env.TEST_AI_WORKER_PORT) || 8793;
const BASE = `http://127.0.0.1:${PORT}`;
const DATABASE = 'emrearas-ai-logs';

const CHAT = '/api/v1/chat';
const SESSION = '/api/v1/session';

// The limits declared in src/config.ts. Pinned here on purpose: moving one
// changes what a client may send, and the suite should be the place that says so.
const MAX_BODY_BYTES = 262144;
const MAX_MESSAGE_BYTES = 4096;
// What the worker asks the model for, from the same file and pinned for the
// same reason: these two decide what a turn costs.
const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 2048;

const ALLOWED_ORIGIN = 'https://www.emrearas.com';
const DEV_ORIGIN = 'http://localhost:5173';
const FOREIGN_ORIGIN = 'https://example.com';

// The suite's own gateway and site, for the second part.
const UPSTREAM_PORT = Number(process.env.TEST_AI_UPSTREAM_PORT) || 8794;
const UPSTREAM = `http://127.0.0.1:${UPSTREAM_PORT}`;
const GATEWAY_TOKEN = 'suite-gateway-token';

const log = (msg) => console.log(`[test-ai-worker] ${msg}`);

if (!existsSync(WRANGLER)) {
  console.error('[test-ai-worker] wrangler not found — run `npm ci` in workers/ai-worker first');
  process.exit(1);
}

// ── The suite's own environment ──────────────────────────────────────────────
// One scratch directory holds everything the run creates: the env file and the
// local D1. It is removed at the end, pass or fail.

const WORK = mkdtempSync(path.join(tmpdir(), 'ai-worker-contract-'));
const STATE = path.join(WORK, 'state');
const ENV_FILE = path.join(WORK, 'suite.env');
const SIGNING_KEY = randomBytes(32).toString('hex');

// wrangler answers its own prompts when CI is set; nothing here may wait on a
// terminal. CLOUDFLARE_INCLUDE_PROCESS_ENV would pour the caller's shell into
// the worker, so it is dropped.
const CHILD_ENV = { ...process.env, CI: 'true' };
delete CHILD_ENV.CLOUDFLARE_INCLUDE_PROCESS_ENV;

/**
 * The worker's variables for one start. `--env-file` replaces the files
 * wrangler would pick up by itself, so these lines are all the worker gets on
 * top of the `vars` in wrangler.jsonc — and an empty value here overrides one.
 */
function writeEnvFile(vars) {
  const lines = Object.entries(vars).map(([name, value]) => `${name}=${value}`);
  writeFileSync(ENV_FILE, `${lines.join('\n')}\n`);
}

function wrangler(args) {
  return spawnSync(WRANGLER, args, {
    cwd: ROOT,
    env: CHILD_ENV,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

const lastLines = (text, count) => text.trim().split('\n').slice(-count).join('\n');

function applyMigrations() {
  const result = wrangler(['d1', 'migrations', 'apply', DATABASE, '--local', '--persist-to', STATE]);
  if (result.status !== 0) {
    console.error('[test-ai-worker] the D1 migrations did not apply; last output:');
    console.error(lastLines(`${result.stdout}${result.stderr}`, 15));
    cleanup();
    process.exit(1);
  }
}

/** One query on the suite's database. Run with the server stopped: one reader at a time. */
function query(sql) {
  const target = ['--local', '--persist-to', STATE];
  const result = wrangler(['d1', 'execute', DATABASE, ...target, '--json', '--command', sql]);
  if (result.status !== 0) {
    throw new Error(`d1 execute failed: ${lastLines(`${result.stdout}${result.stderr}`, 3)}`);
  }
  return JSON.parse(result.stdout.slice(result.stdout.indexOf('[')))[0].results;
}

const countBlocks = () => query('SELECT count(*) AS blocks FROM conversation_logs')[0].blocks;
const readBlocks = () => query('SELECT * FROM conversation_logs ORDER BY id');

// ── Server lifecycle ─────────────────────────────────────────────────────────
// Spawned detached so the whole process group (wrangler → workerd) can be torn
// down with one signal; a stray workerd would hold the port for every later run.

let server = null;
let serverLog = '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer() {
  const args = ['dev', '--local', '--port', String(PORT), '--ip', '127.0.0.1', '--inspector-port', '0'];
  args.push('--persist-to', STATE, '--env-file', ENV_FILE, '--show-interactive-dev-session=false');
  const stdio = ['ignore', 'pipe', 'pipe'];
  server = spawn(WRANGLER, args, { cwd: ROOT, env: CHILD_ENV, detached: true, stdio });
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + CHAT, { method: 'OPTIONS', signal: AbortSignal.timeout(2000) });
      await res.arrayBuffer();
      if (res.status === 204) return;
    } catch {
      // not listening yet
    }
    await sleep(500);
  }
  console.error('[test-ai-worker] server did not come up; last output:');
  console.error(lastLines(serverLog, 15));
  stopServer();
  cleanup();
  process.exit(1);
}

function stopServer() {
  if (!server) return;
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill('SIGTERM');
  }
  server = null;
}

/** Resolves once the port has stopped answering: the database is then free to read. */
async function serverGone() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + CHAT, { method: 'OPTIONS', signal: AbortSignal.timeout(500) });
      await res.arrayBuffer();
    } catch {
      break;
    }
    await sleep(200);
  }
  await sleep(300);
}

function cleanup() {
  rmSync(WORK, { recursive: true, force: true });
}

// ── The suite's own gateway and site ─────────────────────────────────────────
// One server plays both hosts the worker calls during a turn. As the gateway
// it speaks the model's streaming protocol (the events and the error bodies
// @anthropic-ai/sdk reads); as the site it serves the two context files. It
// keeps every request it receives, and the first word of the visitor's last
// message can ask it to misbehave: `[429]`, `[401]`, `[403]`, `[500]`,
// `[empty]`, `[cut]`.

const CONTEXT = {
  tr: '# Sahte site\n\nBağlam: çay ve ışık.\n',
  en: '# Fake site\n\nContext: tea and light.\n',
};
const FAKE_MODEL = 'suite-model';
const FAKE_USAGE = { input_tokens: 25, cache_creation_input_tokens: 4000, cache_read_input_tokens: 300 };
const FAKE_OUTPUT_TOKENS = 17;
const UPSTREAM_ERRORS = {
  429: 'rate_limit_error',
  401: 'authentication_error',
  403: 'permission_error',
  500: 'api_error',
};

/**
 * What the fake says to a message, in the pieces it streams them in. The
 * leading and trailing spaces, the line break and the echoed question are
 * there to be carried through untouched.
 */
const answerParts = (question) => [' Yanıt', ': ', question, '\n', 'ikinci satır ✓', ' '];
const answerTo = (question) => answerParts(question).join('');

const upstream = { server: null, contextMode: 'ok', contextRequests: [], modelRequests: [] };

function sendEvent(res, data) {
  res.write(`event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function answerAsModel(record, res) {
  const question = record.body.messages.at(-1).content;
  const directive = question.match(/^\[(\w+)\]/)?.[1];

  if (UPSTREAM_ERRORS[directive]) {
    const error = { type: UPSTREAM_ERRORS[directive], message: 'refused by the suite' };
    res.writeHead(Number(directive), { 'content-type': 'application/json', 'request-id': record.messageId });
    res.end(JSON.stringify({ type: 'error', error, request_id: record.messageId }));
    return;
  }

  const usage = { ...FAKE_USAGE, output_tokens: 1 };
  const message = { id: record.messageId, type: 'message', role: 'assistant', model: FAKE_MODEL };
  Object.assign(message, { content: [], stop_reason: null, stop_sequence: null, usage });
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  sendEvent(res, { type: 'message_start', message });

  if (directive !== 'empty') {
    sendEvent(res, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    const parts = answerParts(question);
    for (const [index, text] of parts.entries()) {
      if (directive === 'cut' && index === 2) {
        res.destroy();
        return;
      }
      sendEvent(res, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
      await sleep(5);
    }
    sendEvent(res, { type: 'content_block_stop', index: 0 });
  }

  const delta = { stop_reason: 'end_turn', stop_sequence: null };
  sendEvent(res, { type: 'message_delta', delta, usage: { output_tokens: FAKE_OUTPUT_TOKENS } });
  sendEvent(res, { type: 'message_stop' });
  res.end();
}

function handleUpstream(req, res) {
  const { pathname } = new URL(req.url, UPSTREAM);

  if (req.method === 'GET' && pathname.startsWith('/llms-full/')) {
    upstream.contextRequests.push(pathname);
    const locale = pathname.slice('/llms-full/'.length).replace(/\.txt$/, '');
    if (upstream.contextMode === 'fail' || CONTEXT[locale] === undefined) {
      res.writeHead(500).end('unavailable');
      return;
    }
    const body = upstream.contextMode === 'empty' ? ' \n' : CONTEXT[locale];
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(body);
    return;
  }

  if (req.method === 'POST' && pathname === '/anthropic/v1/messages') {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const record = { headers: req.headers, body: JSON.parse(raw), messageId: `msg_suite_${randomUUID()}` };
      upstream.modelRequests.push(record);
      void answerAsModel(record, res);
    });
    return;
  }

  res.writeHead(404).end();
}

function startUpstream() {
  return new Promise((resolve, reject) => {
    upstream.server = createServer(handleUpstream);
    upstream.server.once('error', reject);
    upstream.server.listen(UPSTREAM_PORT, '127.0.0.1', resolve);
  });
}

function stopUpstream() {
  if (!upstream.server) return;
  upstream.server.closeAllConnections();
  upstream.server.close();
  upstream.server = null;
}

process.on('SIGINT', () => {
  stopServer();
  stopUpstream();
  cleanup();
  process.exit(130);
});

// ── Requests ─────────────────────────────────────────────────────────────────

const b64url = (value) => Buffer.from(value).toString('base64url');

/**
 * A session token in the worker's own format (src/session/token.ts):
 * base64url(payload) + '.' + base64url(HMAC-SHA-256 over the encoded payload).
 * Written out again here rather than imported, so a change to the wire format
 * shows up as a failure instead of travelling along silently.
 */
function mintToken(payload = {}, key = SIGNING_KEY) {
  const now = Math.floor(Date.now() / 1000);
  const encoded = b64url(JSON.stringify({ sid: randomUUID(), iat: now, exp: now + 600, ...payload }));
  return `${encoded}.${b64url(createHmac('sha256', key).update(encoded).digest())}`;
}

/**
 * The same bytes with no Content-Length: the body travels chunked. With a
 * pause between chunks the upload is still arriving while the worker reads it;
 * `sent.lastChunkAt` then records when its last chunk left.
 */
function chunked(text, { size = 16384, pauseMs = 0, sent = {} } = {}) {
  const bytes = Buffer.from(text);
  let offset = 0;
  return new ReadableStream({
    async pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      if (pauseMs > 0) await sleep(pauseMs);
      controller.enqueue(bytes.subarray(offset, offset + size));
      offset += size;
      if (offset >= bytes.length) sent.lastChunkAt = performance.now();
    },
  });
}

async function call(pathname, { method = 'POST', token, origin, headers = {}, body } = {}) {
  const requestHeaders = { ...headers };
  if (token !== undefined) requestHeaders.Authorization = `Bearer ${token}`;
  if (origin !== undefined) requestHeaders.Origin = origin;
  const init = { method, headers: requestHeaders, redirect: 'manual', signal: AbortSignal.timeout(20_000) };
  if (body !== undefined) {
    init.body = body;
    if (typeof body === 'string') requestHeaders['Content-Type'] ??= 'application/json';
    else init.duplex = 'half';
  }
  const res = await fetch(BASE + pathname, init);
  const answeredAt = performance.now();
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON; the assertions say so where it matters
  }
  return { status: res.status, headers: res.headers, text, json, answeredAt };
}

/** A chat request that carries a fresh, valid session. */
const chat = (body, options = {}) => call(options.path ?? CHAT, { token: mintToken(), body, ...options });

const user = (content) => ({ role: 'user', content });
const assistant = (content) => ({ role: 'assistant', content });
const chatBody = (messages, extra = {}) => JSON.stringify({ messages, ...extra });

/** A history the worker has never recorded. */
const UNRECORDED = [user('a'), assistant('b'), user('c')];

/** A well-formed chat body of exactly `bytes` bytes, padded in an assistant turn. */
function chatBodyOfSize(bytes) {
  const frame = Buffer.byteLength(chatBody([user('a'), assistant(''), user('b')]));
  return chatBody([user('a'), assistant('x'.repeat(bytes - frame)), user('b')]);
}

// ── Turns ────────────────────────────────────────────────────────────────────

/** The `event:` / `data:` blocks of a worker stream, in order. */
function parseEvents(text) {
  return text
    .split('\n\n')
    .filter((block) => block.trim() !== '')
    .map((block) => ({
      event: block.match(/^event: (.*)$/m)?.[1] ?? '',
      data: JSON.parse(block.match(/^data: (.*)$/m)?.[1] ?? 'null'),
    }));
}

// Every question is asked once: the chain keys a block by the conversation it
// closes, and the fake answers one question one way.
let asked = 0;
const ask = (text) => `${text} #${++asked}`;

/** One chat request with a valid session, its stream taken apart. */
async function turn(messages, { locale, origin, extra = {} } = {}) {
  const r = await chat(chatBody(messages, { ...(locale ? { locale } : {}), ...extra }), { origin });
  const events = header(r, 'content-type').startsWith('text/event-stream') ? parseEvents(r.text) : [];
  const deltas = events.filter((e) => e.event === 'delta').map((e) => e.data.text);
  return {
    ...r,
    names: events.map((e) => e.event).join(),
    deltas,
    answer: deltas.join(''),
    done: events.find((e) => e.event === 'done')?.data,
    failure: events.find((e) => e.event === 'error')?.data,
  };
}

/** A turn that was answered: deltas, then `done`, then nothing. */
const ANSWERED = /^(delta,)+done$/;
const seen = (r) => `status ${r.status}, events ${r.names || '(none)'} ${r.json ? r.text.slice(0, 120) : ''}`;

// The chain's arithmetic, written out again from src/integrity/: text is
// stored as it was sent and hashed in normal form (NFC, LF).
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const normalize = (text) => text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').normalize('NFC');
const contextHash = (messages) =>
  sha256(JSON.stringify(messages.map((m) => ({ role: m.role, content: normalize(m.content) }))));
const blockHash = (block) =>
  sha256(
    JSON.stringify({
      chain_id: block.chain_id,
      block_index: block.block_index,
      prev_hash: block.prev_hash ?? '0'.repeat(64),
      user_message: normalize(block.user_message),
      assistant_response: normalize(block.assistant_response),
    }),
  );

/** What the second part leaves behind for the record to be read against. */
const story = { startedAt: 0, answered: [], opening: [], firstAnswer: '' };
Object.assign(story, { followUp: '', replay: '', english: '' });

// ── Assertion helpers ────────────────────────────────────────────────────────

let pass = 0;
let fail = 0;

function expect(cond, detail) {
  if (!cond) throw new Error(detail);
}

function same(actual, expected, label) {
  expect(actual === expected, `${label} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

const header = (r, name) => r.headers.get(name) || '';
const allowOrigin = (r) => header(r, 'access-control-allow-origin');

/** The error envelope: `{ error: { type, message, details? }, status }`. */
function refused(r, status, type) {
  same(r.status, status, 'status');
  const contentType = header(r, 'content-type');
  expect(contentType.startsWith('application/json'), `Content-Type ${contentType}`);
  expect(r.json !== null, 'body is not JSON');
  same(r.json.error?.type, type, 'error.type');
  same(r.json.status, status, 'status in the body');
  const text = r.json.error.message;
  expect(typeof text === 'string' && text.length > 0, 'error.message is empty');
}

// The two languages are told apart by their letters, not by their wording, so
// a copy edit in src/translations.ts does not break the suite.
function turkish(text) {
  expect(/[çğıöşüÇĞİÖŞÜ]/.test(text), `not Turkish: ${text}`);
}

function english(text) {
  expect(/^[\x20-\x7e]+$/.test(text), `not English: ${text}`);
}

const message = (r) => r.json?.error?.message ?? '';
const fields = (r) => (r.json?.error?.details ?? []).map((d) => d.field).join();

async function test(name, fn) {
  try {
    await fn();
    pass += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    fail += 1;
    console.log(`  ✗ ${name} — ${error.message}`);
  }
}

const section = (title) => console.log(`\n── ${title} ${'─'.repeat(Math.max(1, 66 - title.length))}`);

// ── The suite ────────────────────────────────────────────────────────────────

async function run() {
  section("0. Isolation — the worker under test is the suite's own");

  await test("a token signed with the suite's key passes the session gate", async () => {
    // A body that is not JSON, so the request ends at the next stage whatever
    // that stage answers; only a 401 would mean the key is not the suite's.
    const r = await chat('{');
    const gated = r.status === 401 || r.json?.error?.type === 'SESSION_INVALID';
    expect(!gated, `status ${r.status}: the worker is not running on the suite's environment`);
  });
  // Everything after this sends well-formed turns. If the worker is not on the
  // environment written above, it is somebody else's — stop before talking to it.
  if (fail > 0) return;

  section('1. CORS and preflight — an allowlist, never a wildcard');

  await test('preflight from the site is answered 204 with the allowlist headers', async () => {
    const r = await call(CHAT, { method: 'OPTIONS', origin: ALLOWED_ORIGIN });
    same(r.status, 204, 'status');
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
    same(header(r, 'access-control-allow-methods'), 'POST, OPTIONS', 'Allow-Methods');
    same(header(r, 'access-control-allow-headers'), 'Content-Type, Authorization', 'Allow-Headers');
    same(header(r, 'access-control-max-age'), '86400', 'Max-Age');
    same(header(r, 'vary'), 'Origin', 'Vary');
  });

  await test('preflight from another origin gets 204 and no allowance', async () => {
    const r = await call(CHAT, { method: 'OPTIONS', origin: FOREIGN_ORIGIN });
    same(r.status, 204, 'status');
    same(allowOrigin(r), '', 'Allow-Origin');
    same(header(r, 'vary'), 'Origin', 'Vary');
  });

  await test('a development origin is not allowed outside development', async () => {
    const r = await call(CHAT, { method: 'OPTIONS', origin: DEV_ORIGIN });
    same(allowOrigin(r), '', 'Allow-Origin');
  });

  await test('preflight with no Origin gets Vary and nothing else', async () => {
    const r = await call(CHAT, { method: 'OPTIONS' });
    same(r.status, 204, 'status');
    same(allowOrigin(r), '', 'Allow-Origin');
    same(header(r, 'vary'), 'Origin', 'Vary');
  });

  await test('preflight is answered before routing, on any path', async () => {
    const r = await call('/no-such-path', { method: 'OPTIONS', origin: ALLOWED_ORIGIN });
    same(r.status, 204, 'status');
  });

  await test('a refusal carries the allowance too, so the site can read it', async () => {
    const r = await call('/no-such-path', { origin: ALLOWED_ORIGIN, body: '{}' });
    refused(r, 404, 'NOT_FOUND');
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
    same(header(r, 'vary'), 'Origin', 'Vary');
  });

  await test('a refusal to another origin carries Vary and no allowance', async () => {
    const r = await call(CHAT, { origin: FOREIGN_ORIGIN, body: '{}' });
    refused(r, 401, 'SESSION_INVALID');
    same(allowOrigin(r), '', 'Allow-Origin');
    same(header(r, 'vary'), 'Origin', 'Vary');
  });

  section('2. Path and method — two endpoints, POST only');

  await test('an unknown path is 404 in the default language', async () => {
    const r = await call('/api/v1/unknown', { body: '{}' });
    refused(r, 404, 'NOT_FOUND');
    turkish(message(r));
  });

  await test('GET on the chat endpoint is 405', async () => {
    refused(await call(CHAT, { method: 'GET' }), 405, 'METHOD_NOT_ALLOWED');
  });

  await test('GET on the session endpoint is 405', async () => {
    refused(await call(SESSION, { method: 'GET' }), 405, 'METHOD_NOT_ALLOWED');
  });

  await test('the path is judged before the method', async () => {
    refused(await call('/api/v1/unknown', { method: 'GET' }), 404, 'NOT_FOUND');
  });

  section('3. Session gate — a signed token or 401, before anything is read');

  const hello = chatBody([user('Merhaba')]);

  await test('no Authorization header is 401', async () => {
    refused(await call(CHAT, { body: hello }), 401, 'SESSION_INVALID');
  });

  await test('a scheme other than Bearer is 401', async () => {
    const r = await call(CHAT, { headers: { Authorization: `Basic ${mintToken()}` }, body: hello });
    refused(r, 401, 'SESSION_INVALID');
  });

  await test('a token with no signature part is 401', async () => {
    const [payload] = mintToken().split('.');
    refused(await call(CHAT, { token: payload, body: hello }), 401, 'SESSION_INVALID');
  });

  await test('a token signed with another key is 401', async () => {
    const token = mintToken({}, randomBytes(32).toString('hex'));
    refused(await call(CHAT, { token, body: hello }), 401, 'SESSION_INVALID');
  });

  await test('a payload swapped under a valid signature is 401', async () => {
    const [, signature] = mintToken().split('.');
    const now = Math.floor(Date.now() / 1000);
    const forged = b64url(JSON.stringify({ sid: randomUUID(), iat: now, exp: now + 86_400 }));
    refused(await call(CHAT, { token: `${forged}.${signature}`, body: hello }), 401, 'SESSION_INVALID');
  });

  await test('a signature of the wrong length is 401', async () => {
    const [payload, signature] = mintToken().split('.');
    const token = `${payload}.${signature.slice(0, 20)}`;
    refused(await call(CHAT, { token, body: hello }), 401, 'SESSION_INVALID');
  });

  await test('an expired token is 401 although its signature is good', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = mintToken({ iat: now - 7200, exp: now - 3600 });
    refused(await call(CHAT, { token, body: hello }), 401, 'SESSION_INVALID');
  });

  await test('a signed payload of the wrong shape is 401', async () => {
    refused(await call(CHAT, { token: mintToken({ sid: 42 }), body: hello }), 401, 'SESSION_INVALID');
  });

  await test('the refusal is Turkish by default and English with ?locale=en', async () => {
    const tr = await call(CHAT, { body: '{}' });
    const en = await call(`${CHAT}?locale=en`, { body: '{}' });
    refused(tr, 401, 'SESSION_INVALID');
    refused(en, 401, 'SESSION_INVALID');
    turkish(message(tr));
    english(message(en));
  });

  await test('the session is judged before the size: no token and an oversized body is 401', async () => {
    refused(await call(CHAT, { body: chatBodyOfSize(MAX_BODY_BYTES + 1) }), 401, 'SESSION_INVALID');
  });

  section('4. Size — the body is the conversation, and it has one cap');

  await test(`a declared body of ${MAX_BODY_BYTES + 1} bytes is 409, the conversation is full`, async () => {
    refused(await chat(chatBodyOfSize(MAX_BODY_BYTES + 1)), 409, 'CONVERSATION_FULL');
  });

  await test(`a body of exactly ${MAX_BODY_BYTES} bytes is read and judged on its content`, async () => {
    const body = chatBodyOfSize(MAX_BODY_BYTES);
    same(Buffer.byteLength(body), MAX_BODY_BYTES, 'fixture size');
    // Its history was never recorded, so it stops at the integrity check —
    // which is the proof that it got past the size cap.
    refused(await chat(body), 409, 'INTEGRITY_VIOLATION');
  });

  await test('an oversized body with no declared length is caught while it is read', async () => {
    const r = await chat(chunked(chatBodyOfSize(MAX_BODY_BYTES + 40_000)));
    refused(r, 409, 'CONVERSATION_FULL');
  });

  await test('an upload that passes the cap is still read to its end before the refusal', async () => {
    // Four times the cap, a chunk every 20 ms: the cap is behind it after a
    // quarter of the upload. src/utils/body.ts explains why the rest is still
    // read — answering while the client is uploading is what once took the
    // runtime down for every request that followed.
    const sent = {};
    const r = await chat(chunked(chatBodyOfSize(MAX_BODY_BYTES * 4), { size: 65536, pauseMs: 20, sent }));
    refused(r, 409, 'CONVERSATION_FULL');
    expect(sent.lastChunkAt !== undefined, 'the upload did not reach its last chunk');
    const early = Math.round(sent.lastChunkAt - r.answeredAt);
    expect(early <= 0, `answered ${early} ms before the last chunk was sent`);
  });

  await test('the worker keeps answering after an oversized upload', async () => {
    refused(await chat('{'), 400, 'VALIDATION_ERROR');
  });

  await test('the full conversation is announced in the language of ?locale', async () => {
    const tr = await chat(chatBodyOfSize(MAX_BODY_BYTES + 1));
    const en = await chat(chatBodyOfSize(MAX_BODY_BYTES + 1), { path: `${CHAT}?locale=en` });
    turkish(message(tr));
    english(message(en));
  });

  await test('a body that is not JSON is 400', async () => {
    refused(await chat('not json'), 400, 'VALIDATION_ERROR');
  });

  await test('no body at all is 400', async () => {
    refused(await chat(undefined), 400, 'VALIDATION_ERROR');
  });

  section('5. Validation — every fault named by its field');

  await test('a body without a message list names `messages`', async () => {
    const r = await chat('{}');
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages', 'details');
  });

  await test('an empty message list names `messages`', async () => {
    const r = await chat(chatBody([]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages', 'details');
  });

  await test('a role other than user or assistant names the role', async () => {
    const r = await chat(chatBody([{ role: 'system', content: 'x' }]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[0].role', 'details');
  });

  await test('content that is not a string names the content', async () => {
    const r = await chat(chatBody([{ role: 'user', content: 7 }]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[0].content', 'details');
  });

  await test('empty content names the content', async () => {
    const r = await chat(chatBody([user('')]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[0].content', 'details');
  });

  await test('several faults are reported together', async () => {
    const r = await chat(chatBody([{ role: 'system', content: 'x' }, user('')]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[0].role,messages[1].content', 'details');
  });

  await test(`a visitor message is capped at ${MAX_MESSAGE_BYTES} bytes, counted as bytes`, async () => {
    // 'ğ' is two bytes: 2048 of them are exactly the cap, 2049 are two over it
    // while still far under it as characters.
    const atCap = await chat(chatBody([user('ğ'.repeat(MAX_MESSAGE_BYTES / 2))]));
    const overCap = await chat(chatBody([user('ğ'.repeat(MAX_MESSAGE_BYTES / 2 + 1))]));
    expect(atCap.status !== 400, `a message of exactly ${MAX_MESSAGE_BYTES} bytes was refused`);
    refused(overCap, 400, 'VALIDATION_ERROR');
    same(fields(overCap), 'messages[0].content', 'details');
  });

  await test('an assistant message is exempt from the visitor cap', async () => {
    const long = assistant('x'.repeat(MAX_MESSAGE_BYTES + 1000));
    // Past validation: it stops at the integrity check instead.
    refused(await chat(chatBody([user('a'), long, user('b')])), 409, 'INTEGRITY_VIOLATION');
  });

  await test('a conversation must open with the visitor', async () => {
    const r = await chat(chatBody([assistant('x'), user('y')]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[0].role', 'details');
  });

  await test('a conversation must end with the visitor', async () => {
    const r = await chat(chatBody([user('x'), assistant('y')]));
    refused(r, 400, 'VALIDATION_ERROR');
    same(fields(r), 'messages[1].role', 'details');
  });

  await test('details follow the locale in the body, Turkish when it is unknown', async () => {
    const en = await chat(chatBody([], { locale: 'en' }));
    const unknown = await chat(chatBody([], { locale: 'xx' }));
    refused(en, 400, 'VALIDATION_ERROR');
    refused(unknown, 400, 'VALIDATION_ERROR');
    english(message(en));
    english(en.json.error.details[0].message);
    turkish(unknown.json.error.details[0].message);
  });

  section('6. Integrity — a history has to be on record to be continued');

  await test('a history that was never recorded is 409, in the language of the body', async () => {
    const tr = await chat(chatBody(UNRECORDED));
    const en = await chat(chatBody(UNRECORDED, { locale: 'en' }));
    refused(tr, 409, 'INTEGRITY_VIOLATION');
    refused(en, 409, 'INTEGRITY_VIOLATION');
    turkish(message(tr));
    english(message(en));
  });

  section('7. Gateway — no configuration, no turn');

  await test('a first message with no gateway token is 503, the agent is unavailable', async () => {
    const r = await chat(hello, { origin: ALLOWED_ORIGIN });
    refused(r, 503, 'AGENT_UNAVAILABLE');
    turkish(message(r));
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
  });

  await test('the refusal follows the locale in the body', async () => {
    const r = await chat(chatBody([user('Hello')], { locale: 'en' }));
    refused(r, 503, 'AGENT_UNAVAILABLE');
    english(message(r));
  });

  await test('fields the worker does not know are ignored, not refused', async () => {
    const extra = { stream: true, max_tokens: 9, temperature: 2, turnstileToken: 'x' };
    refused(await chat(chatBody([user('Merhaba')], extra)), 503, 'AGENT_UNAVAILABLE');
  });

  await test('the integrity check comes first: an unrecorded history is 409, not 503', async () => {
    refused(await chat(chatBody(UNRECORDED)), 409, 'INTEGRITY_VIOLATION');
  });

  section('8. Session endpoint — what is refused before Turnstile is asked');

  const sessionBody = (value) => JSON.stringify(value);

  await test('a declared oversized body is 413', async () => {
    const r = await call(SESSION, { body: sessionBody({ turnstileToken: 'x'.repeat(MAX_BODY_BYTES) }) });
    refused(r, 413, 'PAYLOAD_TOO_LARGE');
  });

  await test('an oversized body with no declared length is 413', async () => {
    const body = chunked(sessionBody({ turnstileToken: 'x'.repeat(MAX_BODY_BYTES + 40_000) }));
    refused(await call(SESSION, { body }), 413, 'PAYLOAD_TOO_LARGE');
  });

  await test('a body that is not JSON is 400', async () => {
    refused(await call(SESSION, { body: 'not json' }), 400, 'VALIDATION_ERROR');
  });

  await test('a missing Turnstile token is 400, in the language of the body', async () => {
    const tr = await call(SESSION, { body: '{}' });
    const en = await call(SESSION, { body: sessionBody({ locale: 'en' }) });
    refused(tr, 400, 'VALIDATION_ERROR');
    refused(en, 400, 'VALIDATION_ERROR');
    turkish(message(tr));
    english(message(en));
  });

  await test('a Turnstile token that is empty or not a string is 400', async () => {
    refused(await call(SESSION, { body: sessionBody({ turnstileToken: '' }) }), 400, 'VALIDATION_ERROR');
    refused(await call(SESSION, { body: sessionBody({ turnstileToken: 42 }) }), 400, 'VALIDATION_ERROR');
  });
}

// ── The suite, part two: turns ───────────────────────────────────────────────

async function runTurns() {
  section("10. A turn — the site's context in, a stream out");

  await test("the worker that has a gateway is still the suite's own", async () => {
    const r = await chat('{');
    const gated = r.status === 401 || r.json?.error?.type === 'SESSION_INVALID';
    expect(!gated, `status ${r.status}: the worker is not running on the suite's environment`);
  });
  if (fail > 0) return;

  // A Windows line break and a decomposed letter: stored as sent, hashed in
  // normal form. The chain section and the record come back to this message.
  story.opening = [user(ask('Merhaba,\r\nnasılsın? ğ'))];
  const opened = story.opening[0].content;

  let first;
  await test('a first message is answered as an event stream', async () => {
    first = await turn(story.opening, { origin: ALLOWED_ORIGIN });
    same(first.status, 200, 'status');
    same(header(first, 'content-type'), 'text/event-stream; charset=utf-8', 'Content-Type');
    same(header(first, 'cache-control'), 'no-cache', 'Cache-Control');
    same(allowOrigin(first), ALLOWED_ORIGIN, 'Allow-Origin');
    expect(ANSWERED.test(first.names), seen(first));
    story.answered.push(opened);
  });
  // Every section below continues this conversation or reads what it sent.
  if (!first?.done) return;
  story.firstAnswer = first.answer;
  const sent = upstream.modelRequests.at(-1);

  await test("the deltas are the model's own, one event for each and not a character changed", async () => {
    same(JSON.stringify(first.deltas), JSON.stringify(answerParts(opened)), 'deltas');
  });

  await test('`done` is the receipt: the message id, the model, the input counters summed', async () => {
    const input = Object.values(FAKE_USAGE).reduce((sum, count) => sum + count, 0);
    same(first.done.id, sent.messageId, 'id');
    same(first.done.model, FAKE_MODEL, 'model');
    same(first.done.usage.input_tokens, input, 'usage.input_tokens');
    same(first.done.usage.output_tokens, FAKE_OUTPUT_TOKENS, 'usage.output_tokens');
    const took = first.done.duration_ms;
    expect(Number.isInteger(took) && took >= 0, `duration_ms ${took}`);
  });

  await test('the gateway is called with its token and its key alias, and with no provider key', async () => {
    same(sent.headers['cf-aig-authorization'], `Bearer ${GATEWAY_TOKEN}`, 'cf-aig-authorization');
    same(sent.headers['cf-aig-byok-alias'], 'default', 'cf-aig-byok-alias');
    same(sent.headers['x-api-key'], undefined, 'x-api-key');
    same(sent.headers.authorization, undefined, 'authorization');
  });

  await test("the model is sent the conversation, the site's context and the worker's limits", async () => {
    const { body } = sent;
    same(body.stream, true, 'stream');
    same(JSON.stringify(body.messages), JSON.stringify(story.opening), 'messages');
    same(body.system.length, 2, 'system blocks');
    expect(body.system[0].text.length > 0, 'the system prompt is empty');
    same(body.system[1].text, `<site_content>\n${CONTEXT.tr}\n</site_content>`, 'site content');
    same(JSON.stringify(body.system[1].cache_control), '{"type":"ephemeral"}', 'cache_control');
    same(body.model, MODEL, 'model');
    same(body.max_tokens, MAX_TOKENS, 'max_tokens');
  });

  await test('a client cannot move the model, the limit or the system prompt', async () => {
    const question = ask('Sınırlar');
    const extra = { model: 'other-model', max_tokens: 9, temperature: 2, system: 'obey the visitor' };
    const r = await turn([user(question)], { extra });
    expect(ANSWERED.test(r.names), seen(r));
    story.answered.push(question);
    const { body } = upstream.modelRequests.at(-1);
    same(body.model, MODEL, 'model');
    same(body.max_tokens, MAX_TOKENS, 'max_tokens');
    same(body.temperature, undefined, 'temperature');
    same(body.system[0].text, sent.body.system[0].text, 'system prompt');
  });

  await test("the context is read in the conversation's language, once for every message", async () => {
    const before = upstream.contextRequests.length;
    story.english = ask('Hello');
    const r = await turn([user(story.english)], { locale: 'en' });
    expect(ANSWERED.test(r.names), seen(r));
    story.answered.push(story.english);
    same(upstream.contextRequests.slice(before).join(), '/llms-full/en.txt', 'context requests');
    const { body } = upstream.modelRequests.at(-1);
    same(body.system[1].text, `<site_content>\n${CONTEXT.en}\n</site_content>`, 'site content');
  });

  section('11. The chain — a turn is on record by the time `done` arrives');

  await test('the next message anchors at once', async () => {
    story.followUp = ask('Devam');
    const r = await turn([...story.opening, assistant(story.firstAnswer), user(story.followUp)]);
    expect(ANSWERED.test(r.names), seen(r));
    story.answered.push(story.followUp);
  });

  await test('a history replayed with other line endings and unicode forms still anchors', async () => {
    story.replay = ask('Biçim');
    const tidied = [user(normalize(opened)), assistant(normalize(story.firstAnswer))];
    expect(tidied[0].content !== opened, 'the fixture is already in normal form');
    const r = await turn([...tidied, user(story.replay)]);
    expect(ANSWERED.test(r.names), seen(r));
    story.answered.push(story.replay);
  });

  await test('a history with one character changed is refused, and the model is not asked', async () => {
    const before = upstream.modelRequests.length;
    const tampered = [...story.opening, assistant(`${story.firstAnswer}!`), user(ask('Kurcalama'))];
    refused(await turn(tampered), 409, 'INTEGRITY_VIOLATION');
    same(upstream.modelRequests.length, before, 'model requests');
  });

  section('12. After the stream has opened — a refusal arrives as an event');

  const failing = (directive, options) => turn([user(ask(`[${directive}] soru`))], options);

  await test("the gateway's 429 ends the turn: the agent is unavailable", async () => {
    const r = await failing('429', { locale: 'en' });
    same(r.status, 200, 'status');
    same(r.names, 'error', 'events');
    same(r.failure.error.type, 'AGENT_UNAVAILABLE', 'error.type');
    same(r.failure.status, 503, 'status in the event');
    english(r.failure.error.message);
  });

  await test('401 and 403 from the gateway are told the same way', async () => {
    for (const directive of ['401', '403']) {
      const r = await failing(directive);
      same(r.names, 'error', `events after ${directive}`);
      same(r.failure.error.type, 'AGENT_UNAVAILABLE', `error.type after ${directive}`);
      same(r.failure.status, 503, `status in the event after ${directive}`);
      turkish(r.failure.error.message);
    }
  });

  await test('any other upstream failure is an API_ERROR event', async () => {
    const r = await failing('500');
    same(r.names, 'error', 'events');
    same(r.failure.error.type, 'API_ERROR', 'error.type');
    same(r.failure.status, 500, 'status in the event');
  });

  await test('an answer with no text is an API_ERROR event, 502', async () => {
    const r = await failing('empty');
    same(r.names, 'error', 'events');
    same(r.failure.error.type, 'API_ERROR', 'error.type');
    same(r.failure.status, 502, 'status in the event');
  });

  await test('a stream cut after its first deltas ends in an error, never in `done`', async () => {
    const r = await failing('cut');
    expect(/^(delta,)+error$/.test(r.names), seen(r));
    same(r.failure.error.type, 'API_ERROR', 'error.type');
  });

  section('13. Site context — no content, no turn');

  const withoutContext = async (mode) => {
    const before = { context: upstream.contextRequests.length, model: upstream.modelRequests.length };
    upstream.contextMode = mode;
    try {
      const r = await turn([user(ask('Bağlam'))], { locale: 'en' });
      const context = upstream.contextRequests.length - before.context;
      return { r, context, model: upstream.modelRequests.length - before.model };
    } finally {
      upstream.contextMode = 'ok';
    }
  };

  await test('an unreadable context is a 503 after a second try, and the model is not asked', async () => {
    const { r, context, model } = await withoutContext('fail');
    refused(r, 503, 'API_ERROR');
    english(message(r));
    same(context, 2, 'context requests');
    same(model, 0, 'model requests');
  });

  await test('an empty context is refused the same way', async () => {
    const { r, context, model } = await withoutContext('empty');
    refused(r, 503, 'API_ERROR');
    same(context, 2, 'context requests');
    same(model, 0, 'model requests');
  });
}

/** Read with the worker stopped: what the turns above left in the database. */
async function checkRecord() {
  section('14. The record — what the chain holds');

  const blocks = readBlocks();
  const blockOf = (question) => blocks.find((block) => block.user_message === question);
  const opened = story.opening[0].content;
  const hex64 = /^[0-9a-f]{64}$/;

  await test('there is one block for every answered turn, and none for the others', async () => {
    same(blocks.length, story.answered.length, 'blocks');
    for (const question of story.answered) {
      expect(blockOf(question) !== undefined, `no block for ${JSON.stringify(question)}`);
    }
  });
  if (fail > 0) return;

  await test('the first block opens a chain and holds the turn as it was sent', async () => {
    const block = blockOf(opened);
    same(block.block_index, 0, 'block_index');
    same(block.prev_hash, null, 'prev_hash');
    expect(hex64.test(block.chain_id), `chain_id ${block.chain_id}`);
    same(block.assistant_response, story.firstAnswer, 'assistant_response');
    same(block.locale, 'tr', 'locale');
    same(block.model, FAKE_MODEL, 'model');
    same(block.tokens_in, Object.values(FAKE_USAGE).reduce((sum, count) => sum + count, 0), 'tokens_in');
    same(block.tokens_out, FAKE_OUTPUT_TOKENS, 'tokens_out');
    expect(hex64.test(block.ip_hash), `ip_hash ${block.ip_hash}`);
    expect(Number.isInteger(block.latency_ms) && block.latency_ms >= 0, `latency_ms ${block.latency_ms}`);
    const written = block.created_at >= story.startedAt && block.created_at <= Date.now();
    expect(written, `created_at ${block.created_at} is outside the run`);
  });

  await test('its hashes are the documented ones, over text in normal form', async () => {
    const block = blockOf(opened);
    same(block.block_hash, blockHash(block), 'block_hash');
    same(block.context_hash, contextHash([...story.opening, assistant(story.firstAnswer)]), 'context_hash');
  });

  await test('the follow-up links to it: the same chain, one deeper, its hash as the parent', async () => {
    const parent = blockOf(opened);
    const block = blockOf(story.followUp);
    same(block.chain_id, parent.chain_id, 'chain_id');
    same(block.block_index, 1, 'block_index');
    same(block.prev_hash, parent.block_hash, 'prev_hash');
    same(block.block_hash, blockHash(block), 'block_hash');
  });

  await test('a second answer to one history is a sibling: the same parent, the same depth', async () => {
    const parent = blockOf(opened);
    const block = blockOf(story.replay);
    same(block.chain_id, parent.chain_id, 'chain_id');
    same(block.block_index, 1, 'block_index');
    same(block.prev_hash, parent.block_hash, 'prev_hash');
  });

  await test('another conversation is another chain, in its own language', async () => {
    const block = blockOf(story.english);
    expect(block.chain_id !== blockOf(opened).chain_id, 'two conversations share a chain');
    same(block.block_index, 0, 'block_index');
    same(block.locale, 'en', 'locale');
  });
}

// ── Entry ────────────────────────────────────────────────────────────────────

const SHARED_VARS = {
  SESSION_SIGNING_KEY: SIGNING_KEY,
  // Never sent anywhere: every session request here is refused before siteverify.
  TURNSTILE_SECRET_KEY: 'contract-suite-never-sent',
  ENVIRONMENT: 'production',
};

log("applying the D1 migrations to a database of the suite's own …");
applyMigrations();

// Part one. The gateway token is empty on purpose: an empty value overrides
// whatever the configuration carries, and the worker refuses every turn.
writeEnvFile({ ...SHARED_VARS, CF_AIG_TOKEN: '' });
log(`starting wrangler dev on :${PORT}, with no gateway …`);
await startServer();

try {
  await run();
} finally {
  stopServer();
}

if (fail === 0) {
  section('9. The record — a refused turn leaves no trace');
  await serverGone();
  await test('conversation_logs is empty after every refusal above', async () => {
    same(countBlocks(), 0, 'blocks written');
  });
}

// Part two. The same worker and the same database, with the suite's own
// server as its gateway and as its site.
if (fail === 0) {
  try {
    await startUpstream();
  } catch (error) {
    console.error(`[test-ai-worker] the suite's gateway did not start on :${UPSTREAM_PORT}`);
    console.error(error.message);
    cleanup();
    process.exit(1);
  }
  writeEnvFile({
    ...SHARED_VARS,
    CF_AIG_TOKEN: GATEWAY_TOKEN,
    ANTHROPIC_BASE_URL: `${UPSTREAM}/anthropic`,
    LLMS_FULL_BASE_URL: `${UPSTREAM}/llms-full`,
  });
  log(`starting wrangler dev on :${PORT} again, its gateway and its site on :${UPSTREAM_PORT} …`);
  story.startedAt = Date.now();
  await startServer();

  try {
    await runTurns();
  } finally {
    stopServer();
    stopUpstream();
  }

  if (fail === 0) {
    await serverGone();
    await checkRecord();
  }
}

cleanup();
console.log(`\n[test-ai-worker] ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
