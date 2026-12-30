# Rendering Guide

Türkçe için: [RENDERING-TR.md](RENDERING-TR.md)

Every page of the site is an HTML document produced at build time from React's
server render. The browser does not render this document again. It adopts the
document as it stands (hydration) and attaches its event listeners to it. This
guide describes at which stage and with which files a page is rendered. The
rules to follow when adding a component or a page are here as well. For the
layout of the source, see [STRUCTURE.md](STRUCTURE.md). For adding posts and
for the build commands, see [USAGE-BLOG-TOOLS.md](USAGE-BLOG-TOOLS.md).

## Rendering Stages

A page is rendered in three stages.

| Stage                          | Where it runs                                | Effect          | `useIsClient` | Parts that work only in the browser                                              |
|--------------------------------|----------------------------------------------|-----------------|---------------|----------------------------------------------------------------------------------|
| 1. Server render               | At build time, in Node (`npm run prerender`) | Does not run    | `false`       | The placeholder is written into the document.                                    |
| 2. First render in the browser | In the visitor's browser, during hydration   | Has not run yet | `false`       | The same placeholder is rendered. React matches it with the one in the document. |
| 3. After hydration             | In the same browser, right after             | Has run         | `true`        | The real part takes the placeholder's place.                                     |

The output of the first and the second stage must be the same. React adopts the
document only in that case. If it finds a difference, it discards the part
concerned and renders it from scratch in the browser. The loading indicator may
appear while it does.

On the development server (`npm run dev`) the document does not arrive rendered
and the root element is empty. In that case `main.tsx` renders the page from
scratch. Hydration happens only with built documents.

## useIsClient

`useIsClient` makes the real form of a part render only in the browser.

```ts
export function useIsClient(): boolean {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return isClient;
}
```

React does not run effects during a server render. The value therefore stays
`false` on the server. It is also `false` in the first render in the browser,
because an effect runs after the first render. The two renders thus produce the
same placeholder.

### Parts That Use useIsClient

| Part              | Rendered in stages 1 and 2                  | What replaces it in stage 3                                 |
|-------------------|---------------------------------------------|-------------------------------------------------------------|
| `CodeHighlight`   | A skeleton with as many lines as the code   | The code, highlighted with `shiki`                          |
| `Mermaid`         | A notice that the diagram is loading        | The diagram, drawn with `mermaid`                           |
| `Figure`          | A skeleton in the picture's aspect ratio    | The picture. The skeleton goes when the picture has loaded. |
| `AIChatAssistant` | A skeleton the size of the chat             | The verification box, then the chat                         |
| `DinoGame`        | A small loading indicator                   | The game. The component is not used on any page at present. |

If the chat's two build variables (`VITE_AI_WORKER_PRODUCTION_ENDPOINT`,
`VITE_AI_WORKER_TURNSTILE_SITE_KEY`) are empty, `AIChatAssistant` renders the
"unavailable" notice in all three stages. The value is fixed at build time, so
the two renders are again the same.

### Placeholder Rules

1. A placeholder reads no value that is specific to the browser. `window`, `document`, `localStorage`, the clock and random numbers are read only while `isClient` is `true`, or inside an effect.
2. A placeholder holds the space the real part will take. `CodeHighlight` uses the line count for this, `Figure` the aspect ratio. Otherwise the page shifts in the third stage.

## Stub Modules

`useIsClient` keeps the real form of a part from being rendered. It does not
keep the part's file from being loaded. The server render loads this file to
render the placeholder. When the file is loaded, the `import` lines at its top
run too.

For this reason three libraries are replaced with stub modules (empty modules)
in the server build. The redirection is made with the `alias` setting in
`base/vite.server.config.ts`. The stub modules are in the
`tools/scripts/utils/prerender-utility/stubs/` directory. The replacement
applies to the server build only. The build that goes to the browser contains
the real libraries.

| Library           | Without a stub module                                                                                          |
|-------------------|----------------------------------------------------------------------------------------------------------------|
| `@carbon/ai-chat` | The `/ai` page cannot be rendered. The library asks for `HTMLElement` while it loads, and the server has none. |
| `mermaid`         | The render works. The server build grows by about 10 MB and loads more slowly.                                 |
| `shiki`           | The render works. The server build grows by about 10 MB.                                                       |

A stub module exports the names the component takes with `import` and does
nothing else. Nothing in it is called on the server.

The decision to render is made in the component, the decision to load in the
build configuration. The component decides with `useIsClient` when the real part
is rendered. `base/vite.server.config.ts` decides whether the library enters the
server build. Content files know neither of the two decisions.

## What the Document Carries

The server render writes three attributes onto the document's `<html>` tag.

| Attribute           | Meaning                                                                  | Read by                                                                                                            |
|---------------------|--------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|
| `lang`              | The language the document was rendered in                                | `base/entry/language.ts`. The router is started under it and the value is given to the `LocaleProvider` component. |
| `data-carbon-theme` | The theme the document was rendered in                                   | `main.tsx`. The value is given to the `ThemeProvider` component.                                                   |
| `data-route`        | The route the document was rendered from (`/blog`), without the language | `useDocumentRoute` (`src/shared/lib`). It is read in the first render only.                                        |

- The language of a document is the first part of its address (`/tr/…`, `/en/…`). The worker serves the document of that language, and the browser reads the language from the document. No cookie is read for the language. The theme comes from the cookie the worker reads. An address without a language serves no page: the worker sends it to the address of the default language.
- The "not found" document is written once for each language and theme, and is served for every address that does not exist. In this document the menu is built, in the first render, from the address the document was rendered from. When hydration is complete, the menu follows the real address. The link to the page in the other language is built the same way.

## Head Tags

Every page renders the `<SEO>` component. `SEO` computes the title and the other
tags from its own props and writes them through `useHead`.

- Because no effect runs on the server, `useHead` leaves the tags on `ServerHeadContext` during the render. `prerender.js` writes these tags into the document's `<head>`.
- In the browser the effect inside `useHead` writes the same tags. The tags are updated when the page changes. The language of an open document does not change: another language is another address.
- `SEO` reads the page's address through the router (`useLocation`). There is no `window` on the server.

To add a schema to a page, use the `<SEO schemas={[...]}>` prop.

## Build Pipeline

The `npm run prod` command runs the following steps in order.

| Step           | What it produces                                                                                                                       |
|----------------|----------------------------------------------------------------------------------------------------------------------------------------|
| `gen-covers`   | The cover images of the posts                                                                                                          |
| `build`        | The type check and the browser build. The `dist/` directory and the shell document with an empty root (`dist/index.html`) are created. |
| `build:server` | The application's server render code, as a single file (`build/server/entry-server.js`)                                                |
| `prerender`    | The worker (`dist/_worker.js`), `sitemap.xml`, `robots.txt` and all documents                                                          |
| `llms`         | The llms texts of the pages                                                                                                            |

The route list is not kept in a file. The list is read from the router and the
post directories on every run (`buildRouteList`,
`tools/scripts/lib/route-sources.js`).

The `prerender` step does the following, in order:

1. It reads the route list. If the list is empty, the build stops.
2. It reads the shell document.
3. It determines, for every route and language, the script and style files the page loads.
4. It renders every route and the "not found" page in every language and theme, each from the address it is served at (`/en/blog`). A page that is not written in every language stops the build.
5. If a part of a render is unfinished or has failed, that document is not written and the build stops.
6. It places the render into the shell document and writes the documents as `index.<theme>.<language>.html` (`index.white.tr.html`, `index.g100.en.html`). Every document carries its theme and its language in its name. It removes the shell document after the last document is written.
7. It writes the worker, `sitemap.xml` and `robots.txt`. If one of them cannot be written, the build stops.

Because the page's style links are in the document, the page appears styled
before any script runs.

Every document also preloads the font files that all pages use. The fonts are
declared with `font-display: optional`. A font that does not arrive by the first
paint is not used on that visit, and the text appears in the system font. The
list of the files is the `preload_fonts` setting
(`tools/scripts/utils/prerender-utility/config.yaml`).

## Files

| File                                                 | Role                                                                                                                                                       |
|------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `src/router/index.tsx`                               | The route table (`routes`). The browser and the server use the same table.                                                                                 |
| `base/entry/browser.tsx`                             | The browser's router, started under the language of the document                                                                                           |
| `base/entry/language.ts`                             | The language of the document, read in one place. The address is written under it where it is not.                                                          |
| `base/entry/root.tsx`                                | The root of the route table: the scroll places, and the focus and the title after a move.                                                                  |
| `base/entry/entry-server.tsx`                        | The server render. `render(url, locale, theme)` returns the content of the root and the head tags.                                                         |
| `base/entry/main.tsx`                                | The browser entry. It adopts a filled root and renders an empty one from scratch.                                                                          |
| `base/entry/App.tsx`                                 | The locale and theme providers and the loading indicator. Both entries render this component.                                                              |
| `src/shared/lib/useIsClient.ts`                      | The switch of the parts that work only in the browser                                                                                                      |
| `src/shared/seo/useHead.ts`                          | The head tags                                                                                                                                              |
| `base/vite.server.config.ts`                         | The configuration of the server build and the stub redirections                                                                                            |
| `tools/scripts/utils/prerender-utility/prerender.js` | The script that writes the documents                                                                                                                       |
| `tools/scripts/utils/prerender-utility/stubs/`       | The stub modules                                                                                                                                           |
| `tools/scripts/utils/prerender-utility/_worker.js`   | The worker. It reads the language from the address, selects the documents by language and theme, and sends every other spelling of an address to the page. |
| `tools/scripts/lib/route-sources.js`                 | Reads the router and gives the route list.                                                                                                                 |
| `tools/scripts/test-browser/`                        | The browser tests                                                                                                                                          |

`base`, `src/shared` and `tools` are shared branches.
[STRUCTURE.md](STRUCTURE.md#shared-branches) describes how a change in these
folders is committed.

## Adding a Page or a Component

A new post needs no extra step. The build produces its documents.

A new page is a folder under `src/pages` and a route. To add one:

1. Create the folder and write the two bodies, `index.tr.mdx` and `index.en.mdx`. The first heading (`#`) is the title of the page.
2. Write `meta.json`: the title and the description of the page under `seo.tr` and `seo.en`.
3. Write `index.tsx`. `src/pages/privacy/index.tsx` is the shortest example. It names the body of each language in a table, gives the identity and the route to `<SEO>`, and draws the body with `MDXPageRenderer`.
4. Add the page to `src/router/index.tsx`: a line with `lazy(() => import('@pages/...'))` and a route with the page as its `element`. The build scripts, the server render and the browser read the same table. The build stops on a route whose page is taken another way.
5. If the page belongs in the menu, add a line to `src/local/nav.ts` and its label to the `lang` files of `src/local/layout/MainLayout`.
6. If a body draws one of the site's own components, write the component's rule under `src/local/llms`. The folder `src/local/llms/_template` shows how.
7. Run `npm run generate-llms`. It stops on a value it cannot read. If a component is left without a rule, it names the component and fails. Commit the `llms.tr.txt` and `llms.en.txt` files it writes beside the bodies. The tests on your machine do not notice a page without them, the `Test` workflow does.
8. Run `npm run test:structure`, `npm run prod`, `npm run test:worker` and `npm run test:browser`.

The page enters the site map, the texts for agents and the tests by itself.

The steps to follow when adding a new part that works only in the browser:

1. Wrap the part with `useIsClient`. The placeholder must be rendered while the value is `false`, the real part while it is `true`.
2. Write the placeholder by the two rules above.
3. If the library it uses cannot be loaded on the server, add a redirection to `base/vite.server.config.ts` and a stub module to the `stubs/` directory.
4. Run `npm run prod` and `npm run test:browser`.

A text that changes with the date, the time zone or the visitor must be rendered
the same on the server and in the browser. The post date is therefore formatted
in Istanbul's time zone (`formatBlogDate`). A value that has to change with the
visitor is rendered behind `useIsClient`.

## Hydration Faults

The table below lists the faults that can occur during hydration and how they
show in a production build. The "Suspense boundary" column shows whether React
keeps the part in the document or renders it again in the browser.

| Fault                                                        | Console              | Suspense boundary | `test:browser`                      |
|--------------------------------------------------------------|----------------------|-------------------|-------------------------------------|
| A text the document does not hold                            | React error 418      | Rendered again    | Catches it                          |
| Markup the browser cannot hold                               | React error 418      | Rendered again    | Catches it                          |
| A component that throws during hydration                     | React error 422      | Rendered again    | Catches it                          |
| A state update that reaches a part whose code has not loaded | Silent               | Rendered again    | Catches it                          |
| Page code that throws while it runs                          | The error is written | Kept              | Catches it                          |
| Page code that is not in the build                           | The error is written | Rendered again    | Catches it                          |
| An attribute that differs from the document's                | Silent               | Kept              | Catches it on the development build |

- The typical causes of a text the document does not hold are these: a separate branch for the server and the browser, a random or time-dependent value, a date formatted in the visitor's time zone.
- An example of markup the browser cannot hold is a `<div>` inside a `<p>`.
- With a state update that reaches a part whose code has not loaded, the loading indicator appears and nothing is written to the console.

The fault in the last row does not show in a production build. React does not
correct this difference and writes it to the console only in its development
build. For this reason `test:browser` is also run on a second build, which
carries React's development build. Locally, make this build with the command
below, then run `npm run test:browser`.

```bash
NODE_ENV=development npm run prod
```

This build replaces the production build in the `dist/` directory. When you are
done, run `npm run prod` again.

## What Cloudflare Adds to the Document

On the live domain (`www`) Cloudflare changes the document while sending it to
the browser. These changes are not made on the `pages.dev` addresses.

| Added                | Where                                            | Effect on hydration                                                 |
|----------------------|--------------------------------------------------|---------------------------------------------------------------------|
| The analytics script | At the end of the body, outside the root element | None. React compares only the inside of the root element.           |
| E-mail obfuscation   | Inside the root element                          | The addresses are written back by the `email-decode.min.js` script. |

E-mail obfuscation turns a `mailto:` link into a `/cdn-cgi/l/email-protection`
address and a written address into a placeholder. Cloudflare appends the
`email-decode.min.js` script, which writes the addresses back, to the end of the
body. This script runs while the document is being read. The application's code
starts after the document has been read. When React makes its comparison the
addresses are in place and the document is adopted without a fault.

If the script does not run, React error 418 occurs on the pages that contain an
address and the part concerned is rendered again in the browser. The page
appears correct in the end. A browser that blocks the `/cdn-cgi/` scripts is an
example of this case.

These changes are not present in a local build, in `test:browser` or in a
preview deployment. They can be observed only on the live domain.

## Tests

| Command                | What it checks                                                                                                                                                                                                                                                                                                                     |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `npm run prerender`    | The build stops if a part of a render is unfinished or has failed.                                                                                                                                                                                                                                                                 |
| `npm run test:worker`  | Tests the worker contract against the built `dist/`.                                                                                                                                                                                                                                                                               |
| `npm run test:browser` | Opens every page of the route list, and beneath every page an address that does not exist, in every language and in both themes in a browser. Follows the console errors and the parts React renders again. Clicks every link the pages draw to a page of the site, and compares the page that opens with the address of the link. Uses the question about measurement and the chat as a visitor does, and checks what goes out. |

The tests run against the build output. Run `npm run prod` first. A push runs
all three checks. It also runs the browser test on a second build, which carries
React's development build, and `test:worker` on a third build, whose
`defaultLocale` is the other language. The links are followed on a runner of
their own.

To look at the build yourself, run `npm run preview`. It serves `dist/` with the
worker, as the site is served once it is deployed, at `http://localhost:8788`.

A deployed site is tested with the same command. Build the deployed commit, then
give the address of the deployment. No local server is started.

```bash
npm run test:worker -- --url https://preview.example.pages.dev
```

The browser test runs in three browser engines: Chromium (its headless shell),
Firefox and WebKit. When the Playwright version changes, run the command below
once in the `tools/scripts/` directory.

```bash
npx playwright install --only-shell chromium firefox webkit
```

To run the test in a single engine, give the engine's name.

```bash
npm run test:browser -- --project=firefox
```
