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

import { base64urlEncode, signPayload } from './token';
import type { ConversationPayload } from '../types';

/**
 * Conversation keys: the key a conversation's integrity chain starts from.
 *
 * Format: base64url(payloadJson) + '.' + base64url(HMAC-SHA-256('conversation.' + base64url(payloadJson))),
 * signed with CONVERSATION_SIGNING_KEY. The shape is the session token's, and
 * two things keep one from passing for the other: the secret is another one,
 * and the signed text begins with the purpose. A key has no expiry: it lives
 * as long as the conversation it opens, across every session the visitor
 * solves on the way.
 */

const encoder = new TextEncoder();

/** What the signed text of a conversation key begins with. */
const PURPOSE = 'conversation.';

/**
 * Issue a fresh conversation key.
 * @example const { key, payload } = await issueConversationKey(env.CONVERSATION_SIGNING_KEY);
 */
export async function issueConversationKey(
	signingKey: string,
): Promise<{ key: string; payload: ConversationPayload }> {
	const payload: ConversationPayload = {
		cid: crypto.randomUUID(),
		iat: Math.floor(Date.now() / 1000),
	};

	const encodedPayload = base64urlEncode(encoder.encode(JSON.stringify(payload)));
	const signature = await signPayload(PURPOSE + encodedPayload, signingKey);

	return { key: `${encodedPayload}.${base64urlEncode(signature)}`, payload };
}
