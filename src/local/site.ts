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

import type { Locale } from '@shared/i18n';
import type { AppTheme, ThemePair } from '@shared/theme';
import values from './site.json';

interface Site {
  /** The locales the site is served in, in the order the alternates are listed. */
  locales: readonly Locale[];
  /** The locale the bare address serves. */
  defaultLocale: Locale;
  /** The two themes the switch goes between. The light one is what a first visit gets. */
  themes: ThemePair;
}

// Every language and every theme the shared modules know, by name. The two
// types hold these lists to their own members: a name too few or too many
// does not pass the type check.
const LANGUAGES: Record<Locale, true> = { en: true, tr: true };
const THEMES: Record<AppTheme, true> = { white: true, g10: true, g90: true, g100: true };

/**
 * A value of site.json as one of the names above. The file is data, so what
 * it holds comes as plain text: a name the shared modules do not know stops
 * the site where it starts, with the name in the message.
 */
function known<Name extends string>(names: Record<Name, true>, value: string, what: string): Name {
  if (!Object.hasOwn(names, value)) {
    throw new Error(`src/local/site.json: "${value}" is not ${what} the shared modules know`);
  }
  return value as Name;
}

/**
 * What this site is served in. The values stand in site.json beside this
 * file, which the build tools read too (tools/scripts/lib/site.js): it also
 * holds the address the site is served at, which nothing here needs. `App`
 * gives these to the language and theme providers, and whatever needs them
 * under src/shared reads them there.
 */
export const site: Site = {
  locales: values.locales.map((name) => known(LANGUAGES, name, 'a language')),
  defaultLocale: known(LANGUAGES, values.defaultLocale, 'a language'),
  themes: {
    light: known(THEMES, values.themes.light, 'a theme'),
    dark: known(THEMES, values.themes.dark, 'a theme'),
  },
};
