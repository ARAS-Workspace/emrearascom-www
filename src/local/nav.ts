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
 * Top navigation.
 *
 * An entry is a route and the key of its label. The labels stand with the
 * layout that draws them, one file for each language
 * (layout/MainLayout/lang.<language>.json, under "nav").
 */

/** The keys the layout's text carries under "nav". */
export type NavLabel = 'home' | 'blog' | 'ai';

interface NavItem {
  /** Route this item points at. */
  href: string;
  /** The key of the item's label. */
  label: NavLabel;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'home' },
  { href: '/blog', label: 'blog' },
  { href: '/ai', label: 'ai' },
];
