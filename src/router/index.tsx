import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';

import MainLayout from '@shared/components/layout/MainLayout';
import ErrorPage from '@shared/pages/error/ErrorPage';
import NotFoundPage from '@shared/pages/error/NotFoundPage';

// ── Home (CV) ─────────────────────────────────────────────────────
const HomePage = lazy(() => import('@pages/home'));

// ── Blog ──────────────────────────────────────────────────────────
// Two entries, however many posts. `/blog/:slug` is served by one generic
// renderer that resolves the slug against the content registry, so publishing
// a post never touches this file — see shared/components/blog/posts.ts.
const BlogIndexPage = lazy(() => import('@pages/blog/index'));
const BlogPostPage = lazy(() => import('@pages/blog/post'));

// ── AI ────────────────────────────────────────────────────────────
// The chat component, mounted from an MDX body so the llms pipeline picks the
// page up out of `src/pages/ai/` the same way it picks up a post.
const AIPage = lazy(() => import('@pages/ai'));
const PrivacyPage = lazy(() => import('@pages/privacy'));

// ── Routes ────────────────────────────────────────────────────────
// The table alone. The browser's router is made from it in ./browser.tsx.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'blog',
        element: <BlogIndexPage />,
      },
      {
        path: 'blog/:slug',
        element: <BlogPostPage />,
      },
      {
        path: 'ai',
        element: <AIPage />,
      },
      {
        path: 'privacy',
        element: <PrivacyPage />,
      },
      {
        // Every other address. The not-found page is a page like the rest: it
        // is drawn inside the layout, and the worker serves its prerendered
        // copy with a 404 for an address that names no page.
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
];
