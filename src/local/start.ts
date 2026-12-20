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
 * What this site does once of its own, before the application renders: its
 * style sheets and its lines on the console. Carbon's sheet comes first, with
 * the component styles this site renders, and the sheet for print after it.
 * The browser entry (base/entry/main.tsx) imports this file for what it does
 * and takes no name from it.
 */
import './styles/carbon.scss';
import './styles/print.scss';
import { printConsoleBranding } from './console-branding';

printConsoleBranding();
