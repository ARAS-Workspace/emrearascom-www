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

import React, { Suspense, lazy } from 'react';

import { useLocale, type Locale } from '@shared/i18n';
import { SEO } from '@shared/seo';
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { MDXPageRenderer } from '@shared/mdx/MDXPageRenderer';

import meta from './meta.json';

/**
 * The page of the AI assistant.
 *
 * The body is MDX per locale — the same source the llms pipeline reads — so
 * whatever the page shows and what an agent reads of it can never drift
 * apart. The chat component is called from inside that MDX rather than
 * mounted here, which is also what lets the llms output describe it.
 */
// One entry for each language (Locale): a language without its entry does not
// pass the type check.
const BODY_MAP = {
  tr: lazy(() => import('./index.tr.mdx')),
  en: lazy(() => import('./index.en.mdx')),
} as const satisfies Record<Locale, unknown>;

const AIPage: React.FC = () => {
  const { locale } = useLocale();
  // meta.json holds a block for each language. It is read by the language of
  // the page (Locale), so a language without its block does not pass the type
  // check.
  const seo = meta.seo[locale];
  const Body = BODY_MAP[locale];

  return (
    <>
      <SEO {...seo} path="/ai" />

      <Suspense fallback={<LoadingSpinner fullpage />}>
        <MDXPageRenderer content={Body} />
      </Suspense>
    </>
  );
};

export default AIPage;
