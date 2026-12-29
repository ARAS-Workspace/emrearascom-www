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
 * A start for the llms rules of a site: what its llms texts say where a page
 * draws one of the site's own components. Nothing reads the folder _template.
 * The generator reads src/local/llms/rules.ts, and a site whose pages draw the
 * shared components alone has no such file: their rules stand in the
 * generator itself (tools/agentic-data-builder/lib/rules).
 *
 * To begin, copy rules.ts and lib/ from here to src/local/llms/, take the
 * samples out, and write a rule for each component of the site that a page
 * body draws:
 *
 *   rules.ts         the table, component tag → rule, and nothing else
 *   lib/<Tag>.ts     one rule, in the file its tag names, exported under the
 *                    name of the tag
 *   lib/_shared/     what rules share
 *
 * A rule is a function of the tag's props, its node and the context of the
 * page (RuleFn, tools/agentic-data-builder/lib/types.js). It gives the
 * markdown that is written in the place of the tag. A tag is looked up by its
 * name, in this table first and then among the generator's own rules. A
 * component that has no rule is written as one line that names it. A rule that
 * gives an empty text stops the run: null says that there is nothing to write.
 *
 * The samples are the four kinds of rule there are: a sentence of the rule's
 * own (SampleSentence), the words the body gives the tag (SampleProps), a
 * file the page keeps in its data folder (SampleData), and a component that
 * hands its props to a shared one (SampleWrapper).
 *
 * Node runs these files as they stand, with nothing built. A file is taken by
 * its path from the file that takes it, with its .ts ending, and a type by
 * `import type`. The short name @tools gives types alone.
 *
 * npm run generate-llms writes the texts again. It names a rule that no body
 * asked for. If a component is left without a rule, it names the component and
 * fails.
 */

import type { RuleFn } from '@tools/agentic-data-builder/lib/types.js';

import { SampleSentence } from './lib/SampleSentence.ts';
import { SampleProps } from './lib/SampleProps.ts';
import { SampleData } from './lib/SampleData.ts';
import { SampleWrapper } from './lib/SampleWrapper.ts';

export const rules: Record<string, RuleFn> = {
  SampleSentence,
  SampleProps,
  SampleData,
  SampleWrapper,
};
