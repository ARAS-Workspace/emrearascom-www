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
 * How a conversation key is issued.
 *
 * A conversation's integrity chain starts from a key only this worker gives
 * out: POST /api/v1/conversation, behind the session token. The client asks
 * for one before the first message of a conversation and keeps it beside the
 * conversation. This file holds the endpoint to that: who is given a key, the
 * key's format, and the secret and the purpose it is signed with.
 *
 * It runs the way every suite here does (see harness.mts).
 *
 * Usage:
 *   npm test -- test/conversation-key.mts
 */

import { createHmac } from 'node:crypto';

import { afterAll, describe, test, vi } from 'vitest';

import {
  ALLOWED_ORIGIN,
  CONVERSATION,
  CONVERSATION_SIGNING_KEY,
  SIGNING_KEY,
  allowOrigin,
  b64url,
  call,
  english,
  expect,
  header,
  message,
  mintToken,
  refused,
  same,
  turkish,
  upstream,
} from './harness.mts';
import type { Called } from './harness.mts';

/** What a conversation key carries (src/session/conversation.ts), read back out of it. */
interface Payload {
  cid: string;
  iat: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The key the worker answered with. */
const keyOf = (r: Called): string => {
  const key = (JSON.parse(r.text) as { key?: unknown }).key;
  expect(typeof key === 'string', `no key in ${r.text}`);
  return key;
};

const partsOf = (key: string) => {
  const parts = key.split('.');
  same(parts.length, 2, 'parts');
  const [encoded, signature] = parts;
  return { encoded, signature, payload: JSON.parse(Buffer.from(encoded, 'base64url').toString()) as Payload };
};

const signedWith = (text: string, secret: string) => b64url(createHmac('sha256', secret).update(text).digest());

/** A key asked for with a fresh, valid session, from the site. */
const issue = () => call(CONVERSATION, { token: mintToken(), origin: ALLOWED_ORIGIN });

// A call to an address the harness does not answer was refused where it was
// made. Here it also fails the run, whatever the tests made of it.
afterAll(() => {
  expect(upstream.strays.length === 0, `the worker called out: ${upstream.strays.join(', ')}`);
});

describe('1. Who is given a key — a session, and nothing less', () => {
  test('a request with no session is 401, in Turkish by default and in English when asked', async () => {
    const plain = await call(CONVERSATION);
    refused(plain, 401, 'SESSION_INVALID');
    turkish(message(plain));

    const asked = await call(`${CONVERSATION}?locale=en`);
    refused(asked, 401, 'SESSION_INVALID');
    english(message(asked));
  });

  test('a session that does not hold is 401: another signer, a lapsed one, a bare word', async () => {
    const now = Math.floor(Date.now() / 1000);
    const tokens = [
      mintToken({}, 'not-the-worker-key'),
      mintToken({ iat: now - 7200, exp: now - 3600 }),
      'Bearer',
    ];
    for (const token of tokens) {
      refused(await call(CONVERSATION, { token }), 401, 'SESSION_INVALID');
    }
  });

  test('a session is given a key, with the allowance for the site to read it', async () => {
    const r = await issue();
    same(r.status, 200, 'status');
    const contentType = header(r, 'content-type');
    expect(contentType.startsWith('application/json'), `Content-Type ${contentType}`);
    same(allowOrigin(r), ALLOWED_ORIGIN, 'Allow-Origin');
    keyOf(r);
  });

  test('the endpoint takes POST and is preflighted like the others', async () => {
    refused(await call(CONVERSATION, { method: 'GET', token: mintToken() }), 405, 'METHOD_NOT_ALLOWED');
    const preflight = await call(CONVERSATION, { method: 'OPTIONS', origin: ALLOWED_ORIGIN });
    same(preflight.status, 204, 'preflight status');
    same(allowOrigin(preflight), ALLOWED_ORIGIN, 'preflight Allow-Origin');
  });
});

describe('2. The key — its fields, its secret and its purpose', () => {
  test('a key carries a conversation id and the second it was issued, and no expiry', async () => {
    const issuedAt = Date.UTC(2031, 4, 17, 9, 30, 0);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(issuedAt);
    let r: Called;
    try {
      r = await issue();
    } finally {
      clock.mockRestore();
    }
    const { payload } = partsOf(keyOf(r));
    same(Object.keys(payload).sort().join(), 'cid,iat', 'payload fields');
    expect(UUID.test(payload.cid), `cid ${payload.cid}`);
    same(payload.iat, issuedAt / 1000, 'iat');
  });

  test('a key is signed with CONVERSATION_SIGNING_KEY over its purpose and its payload', async () => {
    const { encoded, signature } = partsOf(keyOf(await issue()));
    same(signature, signedWith(`conversation.${encoded}`, CONVERSATION_SIGNING_KEY), 'signature');
  });

  test('a key is signed neither with the session secret nor without its purpose', async () => {
    const { encoded, signature } = partsOf(keyOf(await issue()));
    expect(CONVERSATION_SIGNING_KEY !== SIGNING_KEY, 'the run was given one secret for both');
    expect(signature !== signedWith(`conversation.${encoded}`, SIGNING_KEY), 'signed with the session secret');
    expect(signature !== signedWith(encoded, CONVERSATION_SIGNING_KEY), 'signed without its purpose');
  });

  test('two keys issued in the same second are two conversations', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2031, 4, 17, 9, 30, 0));
    try {
      const first = partsOf(keyOf(await issue())).payload;
      const second = partsOf(keyOf(await issue())).payload;
      same(first.iat, second.iat, 'the second');
      expect(first.cid !== second.cid, `both keys name ${first.cid}`);
    } finally {
      clock.mockRestore();
    }
  });
});
