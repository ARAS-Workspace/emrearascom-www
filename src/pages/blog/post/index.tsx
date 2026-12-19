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

import React from 'react';
import { useParams } from 'react-router-dom';

import { useLocale } from '@shared/i18n';
import { BlogPost } from '@shared/blog/BlogPost';
import { NotFoundPage } from '@shared/errors/NotFoundPage';
import { blogPosting } from '@local/seo/schemas';
import { site } from '@local/site';
import { getPost, getPostBody } from '../registry';

/**
 * The one component behind every `/blog/:slug` URL.
 *
 * It resolves the slug against the content registry rather than being
 * generated per post — which is what lets a new post be a pure filesystem
 * addition with no router edit. The build side expands the same directory
 * listing into concrete prerendered routes, so an unknown slug only ever
 * happens on a hand-typed or stale URL. Such an address gets the site's
 * not-found page, the one every other missing address gets.
 */
const BlogPostPage: React.FC = () => {
  const { slug } = useParams();
  const { locale } = useLocale();
  const meta = getPost(slug);

  if (!meta) return <NotFoundPage />;

  return (
    <BlogPost
      meta={meta}
      body={getPostBody(meta.slug, locale)}
      schemas={[blogPosting(meta)]}
      timeZone={site.timeZone}
    />
  );
};

export default BlogPostPage;
