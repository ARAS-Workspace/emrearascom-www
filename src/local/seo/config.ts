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

import type { SeoConfig } from '@shared/seo';
import tr from './seo.json';
import en from './seo.en.json';

/**
 * The identity of this site, once per language: its name, address, author,
 * profiles and default image. `App` gives it to the SEO module, which writes
 * the head tags from it and hands it to every schema as `context.site`.
 */
export const seoConfig: SeoConfig = { tr, en };
