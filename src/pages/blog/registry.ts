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
 * under `src/pages/blog/posts/<slug>/` holding a `meta.json` and one MDX
 * body for each language (`index.<language>.mdx`), and it appears. Move that
 * directory elsewhere and it is unpublished.
 * There is no router entry to add, no wrapper component to write, and no
 * `draft` flag — git already tracks what exists.
 *
 * `tools/scripts/lib/route-sources.js` walks the same directory on the build side to
 * expand `/blog/:slug` into concrete prerendered routes. The two must agree on
 * the layout, and so must every other build tool that reads a post's folder.
 *
 * What is read here is handed to the blog module, which builds the registry
 * the two blog pages take from this file.
 */

import { isLocale, type Locale } from '@shared/i18n';
import { createPostRegistry } from '@shared/blog/posts';
import type { BlogPostFile } from '@shared/blog/blog-types';

// Metadata is eager: it is small, and the listing page needs every post's
// front matter up front to sort and paginate. Bodies stay lazy (below).
const metaModules = import.meta.glob<BlogPostFile>('/src/pages/blog/posts/*/meta.json', {
  eager: true,
  import: 'default',
});

// Bodies are per-locale and lazy — one chunk per post per language, fetched
// only when that post is opened. One glob takes them all, and a body's
// language is the one its file is named with (`index.<language>.mdx`).
const bodyFiles = import.meta.glob('/src/pages/blog/posts/*/index.*.mdx');

// The loaders by language, as the blog module takes them. One entry for each
// language (Locale): a language without its entry does not pass the type
// check.
const bodyModules: Record<Locale, typeof bodyFiles> = { tr: {}, en: {} };

// A body named with anything but a language of the site stops the registry,
// in whatever folder under posts/ it stands. A folder is a post when it holds
// a meta.json, and the sentence calls the folder by what it is.
for (const [file, load] of Object.entries(bodyFiles)) {
  const [slug, name] = file.split('/').slice(-2);
  const language = name.slice('index.'.length, -'.mdx'.length);
  if (!isLocale(language)) {
    const kind = Object.hasOwn(metaModules, `${file.slice(0, -name.length)}meta.json`) ? 'post' : 'folder';
    throw new Error(`The ${kind} "${slug}" holds ${file.slice(1)}, and "${language}" is not a language of the site`);
  }
  bodyModules[language][file] = load;
}

// A post has a body in every language of the site: the build stops on one
// that has not, and so does the registry.
for (const file of Object.keys(metaModules)) {
  const [slug] = file.split('/').slice(-2);
  for (const [language, loaders] of Object.entries(bodyModules)) {
    const body = file.replace(/meta\.json$/, `index.${language}.mdx`);
    if (Object.hasOwn(loaders, body)) continue;
    throw new Error(`The post "${slug}" is not written in every language of the site: ${body.slice(1)} is not there`);
  }
}

export const { posts, getPost, getPostBody } = createPostRegistry(metaModules, bodyModules);
