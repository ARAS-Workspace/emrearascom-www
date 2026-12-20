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
 * The structured data of this site.
 *
 * Every schema here has the one form the SEO module asks for: given the
 * context of the page (its language, the identity of the site, the makers of
 * addresses and `@id`s), it returns the node. A page hands `SEO` a list of
 * them. The facts are written out here, in the site's own area: nothing under
 * src/shared knows who this site is about.
 */

import type { Schema } from '@shared/seo';
import { coverPath, type BlogPostMeta } from '@shared/blog/blog-types';
import { toISO, toPlainISO } from '@shared/lib/date-helpers';
import { site } from '../site';

// ============================================================================
// Identity constants
// ----------------------------------------------------------------------------
// Facts about the site owner that do not belong in the locale SEO JSON
// (jobTitle / worksFor / knowsAbout have no place in the OpenGraph-oriented
// identity). Name, url and social handles come from the site's identity.
// ============================================================================

const PERSON = {
  jobTitle: { tr: 'Bilgisayar Mühendisi', en: 'Computer Engineer' },
  worksFor: { name: 'ARTEK', url: 'https://www.artek.tc' },
  knowsAbout: {
    tr: ['Yazılım Geliştirme', 'Ağ Teknolojileri', 'Bilgi Güvenliği', 'Sistem Mimarisi', 'Açık Kaynak'],
    en: ['Software Engineering', 'Networking', 'Information Security', 'System Architecture', 'Open Source'],
  },
  // Owned profiles beyond the social handles in seoConfig; merged into sameAs.
  sameAs: ['https://www.phantom.tc', 'https://www.artek.tc'],
} as const;

// ============================================================================
// The nodes other nodes point at
// ============================================================================

/**
 * The Person this whole site revolves around, as a full node. The home page
 * carries it: on its own and as the ProfilePage's `mainEntity`. Its `@id` is
 * the one every author and publisher reference resolves to.
 */
export const person: Schema = (context) => {
  const social = Object.values(context.site.social).filter(Boolean) as string[];
  const sameAs = Array.from(new Set([...social, ...PERSON.sameAs]));
  return {
    '@type': 'Person',
    '@id': context.id('person'),
    name: context.site.author.name,
    url: context.url(),
    jobTitle: PERSON.jobTitle[context.locale],
    worksFor: {
      '@type': 'Organization',
      name: PERSON.worksFor.name,
      url: PERSON.worksFor.url,
    },
    knowsAbout: PERSON.knowsAbout[context.locale],
    ...(sameAs.length > 0 && { sameAs }),
  };
};

/**
 * Reference to that Person, used for author and publisher.
 *
 * Carries `@type`, `name` and `url` alongside the `@id` rather than the `@id`
 * alone. The full Person node lives only on the home page, so on a standalone
 * post a bare `{ @id }` can't be resolved — a validator then reports an
 * untyped "Thing" with no name. Repeating the type and name here keeps the
 * reference self-describing while the shared `@id` still ties it to the one
 * canonical Person.
 */
export const personRef: Schema = (context) => ({
  '@type': 'Person',
  '@id': context.id('person'),
  name: context.site.author.name,
  url: context.url(),
});

/** The WebSite node every page's `isPartOf` points at. */
export const webSite: Schema = (context) => ({
  '@type': 'WebSite',
  '@id': context.id('website'),
  name: context.site.name,
  url: context.url(),
});

// ============================================================================
// The pages
// ============================================================================

/**
 * The home page as the profile of the person. Embeds the full Person as
 * `mainEntity`, so the page is self-contained.
 */
export const profilePage: Schema = (context) => ({
  '@type': 'ProfilePage',
  '@id': context.id('profilepage'),
  url: context.url(),
  name: context.site.title,
  inLanguage: context.language,
  isPartOf: webSite(context),
  mainEntity: person(context),
});

/**
 * The post listing. The visible name and description are passed in rather
 * than written here again: the listing page's own copy stays their one source.
 * The listing changes with its posts, so its date is the latest of theirs.
 */
export const blog =
  (copy: { name: string; description: string }, posts: readonly BlogPostMeta[]): Schema =>
  (context) => {
    const changed = posts
      .map((post) => post.kv.updatedAt)
      .sort((a, b) => toPlainISO(a).localeCompare(toPlainISO(b)))
      .at(-1);
    return {
      '@type': 'Blog',
      '@id': context.id('blog', '/blog'),
      url: context.url('/blog'),
      name: copy.name,
      description: copy.description,
      inLanguage: context.language,
      ...(changed ? { dateModified: toISO(changed, site.timeZone) } : {}),
      isPartOf: webSite(context),
      author: personRef(context),
      publisher: personRef(context),
    };
  };

/**
 * One post. Tags ride along as `keywords` — the one place they carry weight,
 * since they are not a navigable taxonomy.
 */
export const blogPosting =
  (meta: BlogPostMeta): Schema =>
  (context) => {
    const seo = meta.seo[context.locale] ?? meta.seo[site.defaultLocale];
    const path = `/blog/${meta.slug}`;
    const url = context.url(path);
    return {
      '@type': 'BlogPosting',
      '@id': context.id('post', path),
      url,
      mainEntityOfPage: url,
      headline: seo.title,
      description: seo.description,
      inLanguage: context.language,
      datePublished: toISO(meta.kv.createdAt, site.timeZone),
      dateModified: toISO(meta.kv.updatedAt, site.timeZone),
      // A byline that names someone other than the site owner must not resolve
      // to the owner's Person node, or the schema would credit the wrong author.
      author:
        meta.author && meta.author !== context.site.author.name
          ? { '@type': 'Person', name: meta.author }
          : personRef(context),
      publisher: personRef(context),
      isPartOf: { '@id': context.id('blog', '/blog') },
      ...(seo.tags?.length ? { keywords: seo.tags } : {}),
      image: context.url(coverPath(meta, context.locale)),
    };
  };
