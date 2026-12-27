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

import type { RuleContext } from '@tools/agentic-data-builder/lib/types.js';

/**
 * The text of a language, as a rule writes a sentence of its own: once for
 * each language it has, Turkish and English at the least. A language the rule
 * has no text in gets the English one. A sentence in one more language is one
 * more key of the table.
 */
export const inLanguage = <Texts extends { tr: unknown; en: unknown }>(texts: Texts, { locale }: RuleContext): Texts[keyof Texts] =>
  (texts[(locale ?? 'en') as keyof Texts] ?? texts.en) as Texts[keyof Texts];
