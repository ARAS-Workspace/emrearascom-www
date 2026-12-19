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
 * The posts of this site — the only module that knows where they live on disk.
 *
 * Publishing a post is a filesystem act, not a code edit: drop a directory
 * under `src/pages/blog/posts/<slug>/` holding a `meta.json` and the MDX
 * bodies, and it appears. Move that directory elsewhere and it is unpublished.
 * There is no router entry to add, no wrapper component to write, and no
 * `draft` flag — git already tracks what exists.
 *
 * `tools/scripts/lib/route-sources.js` walks the same directory on the build side to
 * expand `/blog/:slug` into concrete prerendered routes. The two must agree on
 * the layout; this file and that one are the only places that encode it.
 *
 * What is read here is handed to the blog module, which builds the registry
 * the two blog pages take from this file.
 */

import { createPostRegistry } from '@shared/blog/posts';
import type { BlogPostFile } from '@shared/blog/blog-types';
import { site } from '@local/site';

// Metadata is eager: it is small, and the listing page needs every post's
// front matter up front to sort and paginate. Bodies stay lazy (below).
const metaModules = import.meta.glob<BlogPostFile>('/src/pages/blog/posts/*/meta.json', {
  eager: true,
  import: 'default',
});

// Bodies are per-locale and lazy — one chunk per post per language, fetched
// only when that post is opened.
const bodyModules = {
  tr: import.meta.glob('/src/pages/blog/posts/*/index.mdx'),
  en: import.meta.glob('/src/pages/blog/posts/*/index.en.mdx'),
};

// A post with no body in the language of the page shows the one in the
// site's default language.
export const { posts, getPost, getPostBody } = createPostRegistry(metaModules, bodyModules, site.defaultLocale);
