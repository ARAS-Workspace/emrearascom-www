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

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { inLanguage } from './_shared/language.ts';

/**
 * A component that is used on the page and holds no text of its own, a
 * calculator or a map: a line says what it is, in the language of the text.
 */
export const SampleSentence: RuleFn = (_props, _node, context) =>
  inLanguage({
    tr: '> [SampleSentence] Sayfada kullanılan bir araç. Canlı sayfada denenebilir.',
    en: '> [SampleSentence] A tool that is used on the page. It can be tried on the live page.',
  }, context);
