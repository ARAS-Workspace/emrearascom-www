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

import { isLocale, type Locale } from '@shared/i18n';
import { isAppTheme, type ThemePair } from '@shared/theme';
import values from './site.json';

interface Site {
  /** The address the site is served at. */
  url: string;
  /** The locales the site is served in, in the order the alternates are listed. */
  locales: readonly Locale[];
  /** The locale the bare address serves. */
  defaultLocale: Locale;
  /** The two themes the switch goes between. The light one is what a first visit gets. */
  themes: ThemePair;
  /** The time zone the dates of the content are written in, by its name in the IANA database. */
  timeZone: string;
}

/**
 * A value of site.json as a name the shared modules know. The file is data,
 * so what it holds comes as plain text. The language module and the theme
 * module say which names they know (`isLocale`, `isAppTheme`): a name they
 * do not know stops the site where it starts, with the name in the message.
 */
function known<Name extends string>(knows: (name: string) => name is Name, value: string, what: string): Name {
  if (!knows(value)) {
    throw new Error(`src/local/site.json: "${value}" is not ${what} the shared modules know`);
  }
  return value;
}

/**
 * The time zone of site.json as a zone the runtime knows. A name `Intl` does
 * not take stops the site where it starts, the way a language or a theme the
 * shared modules do not know does. A value that is no text is stopped too:
 * `Intl` would take the zone of the machine for it.
 */
function zone(value: string): string {
  try {
    if (typeof value !== 'string') throw new RangeError('not a name');
    new Intl.DateTimeFormat('en', { timeZone: value });
  } catch {
    throw new Error(`src/local/site.json: "${value}" is not a time zone the runtime knows`);
  }
  return value;
}

/**
 * Where this site is served, what it is served in, and the time zone its
 * dates are written in. The values stand in site.json beside this file, which
 * the build tools read too (tools/scripts/lib/site.js). The address goes into
 * the site's SEO identity (seo/config.ts), so the tags of a page name the
 * address the site map is written with. The build tools hold it to the form
 * of an address before they draw a page with it, and it is given here as it
 * stands. `App` gives the languages and the themes to their providers, and
 * whatever needs them under src/shared reads them there. The time zone goes
 * to what writes a date: the blog pages hand it to the components they draw,
 * and the site's schemas read it here.
 */
export const site: Site = {
  url: values.url,
  locales: values.locales.map((name) => known(isLocale, name, 'a language')),
  defaultLocale: known(isLocale, values.defaultLocale, 'a language'),
  themes: {
    light: known(isAppTheme, values.themes.light, 'a theme'),
    dark: known(isAppTheme, values.themes.dark, 'a theme'),
  },
  timeZone: zone(values.timeZone),
};
