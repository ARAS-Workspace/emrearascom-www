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

import type { Locale } from '@shared/translations';
import type { ThemePair } from '@shared/hooks';

interface Site {
  /** The locales the site is served in, in the order the alternates are listed. */
  locales: readonly Locale[];
  /** The locale the bare address serves. */
  defaultLocale: Locale;
  /** The two themes the switch goes between. The light one is what a first visit gets. */
  themes: ThemePair;
}

/**
 * What this site is served in. `App` gives these to the language and theme
 * providers, and whatever needs them under src/shared reads them there.
 */
export const site: Site = {
  locales: ['tr', 'en'],
  defaultLocale: 'tr',
  themes: { light: 'white', dark: 'g100' },
};
