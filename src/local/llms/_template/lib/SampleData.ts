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

import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

/**
 * A component that draws a list the page keeps in its data folder, one file
 * for each language (data/list.<language>.json). The text carries the
 * list itself, read in the language of the text. A page that has no such
 * file stops the run, with the name of the file.
 */
export const SampleData: RuleFn = (_props, _node, { sourceDir, locale }) => {
  if (!sourceDir) throw new Error('SampleData: the rule is given no page folder');
  const items: { name: string; note: string }[] = JSON.parse(readFileSync(path.join(sourceDir, 'data', `list.${locale}.json`), 'utf8'));
  return items.map(({ name, note }) => `- **${name}:** ${note}`).join('\n');
};
