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

/**
 * A component that shows the words the body gives it: the title in bold and
 * the text under it. A value is a text where the body writes it out
 * (title="…"), and no text where it is put together while the page runs
 * (title={…}). A tag without a title the rule can read stops the run: the
 * text would leave out what the page shows, and nothing would say so.
 */
export const SampleProps: RuleFn = ({ title, text }) => {
  if (typeof title !== 'string') throw new Error('SampleProps: the body gives it no title that is written out');
  return typeof text === 'string' ? `**${title}**\n\n${text}` : `**${title}**`;
};
