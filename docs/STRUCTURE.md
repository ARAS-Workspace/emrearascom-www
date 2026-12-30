# Structure Guide

Türkçe için: [STRUCTURE-TR.md](STRUCTURE-TR.md)

The source of the site is split into three areas under `src/`. The shared
modules stand in one area, the files that are the site's own in another, and the
pages in the third. This guide describes which area a file goes into, what a
folder gives to the outside and how, and where the texts are kept. The command
that checks these rules is here as well. For how the pages are rendered, see
[RENDERING.md](RENDERING.md). For adding posts and for the build commands, see
[USAGE-BLOG-TOOLS.md](USAGE-BLOG-TOOLS.md).

## Areas

| Area         | What stands in it                                                                                                                 | Where it may take from                      |
|--------------|-----------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| `src/shared` | The modules that are not specific to the site: language, theme, SEO, the MDX components, the blog, the chat and the error pages.  | Only `src/shared`. The steps set the order. |
| `src/local`  | The site's values, its SEO identity and schemas, its logo, the page layout, the menu, the start file and the site's style sheets. | `src/shared`                                |
| `src/pages`  | The pages, the pages' own components and their content.                                                                           | `src/shared` and `src/local`                |

No file under `src/shared` takes anything from `src/local` or `src/pages`, and
no file under `src/local` takes anything from `src/pages`. If a shared component
needs a value that is specific to the site, the value is given to the component
as a prop or through a provider.

Paths inside the project are written with three aliases: `@shared`, `@local` and
`@pages`. The entry files take the route table with `@routes`.

The entry files stand outside these three areas and put the application
together.

| File                          | What it does                                                                                                          |
|-------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| `base/entry/main.tsx`         | The browser entry. Of the site it takes only the `@local/start` file.                                                 |
| `base/entry/App.tsx`          | Sets up the language, theme and SEO providers. Takes the values from the `@local/site` and `@local/seo/config` files. |
| `base/entry/entry-server.tsx` | The server render entry.                                                                                              |
| `base/entry/browser.tsx`      | The browser router.                                                                                                   |
| `base/entry/language.ts`      | The language of the document. The router is started under it.                                                         |
| `src/router/index.tsx`        | The route table. Lists the pages of the site.                                                                         |

## Shared Branches

The parts that are not specific to the site stand in the
[www-framework](https://github.com/ARAS-Workspace/www-framework) repository. Each
part is a branch of its own there and a submodule in this repository.

| Folder       | Branch   | What stands in it                                                                    |
|--------------|----------|--------------------------------------------------------------------------------------|
| `src/shared` | `shared` | The shared modules.                                                                  |
| `tools`      | `tools`  | The build scripts, the prerender and the tests.                                      |
| `base`       | `base`   | The list of shared packages, the Vite and TypeScript configuration, the entry files. |

In a fresh clone these three folders are empty. The folders are filled first and
the packages are installed after that.

```bash
./framework.sh
```

```bash
npm ci
```

The build scripts and the `llms` generator have packages of their own. They are
installed too for `npm run prod`, the tests and `npm run generate-llms`.

```bash
npm --prefix tools/scripts ci
```

```bash
npm --prefix tools/agentic-data-builder ci
```

To change a file in these folders:

1. Make the change and run the tests in the site.
2. Commit inside the folder and push. The commit goes onto the folder's own branch.
3. Commit and push in the site as well. The site then names the folder's new commit.

`./framework.sh update` brings the newest commit of each branch and installs the
packages of the site and of the tools. The README of the www-framework
repository describes what else the script does.

The site's `package.json` lists only the site's own packages. The packages every
site uses are in `base/package.json`. A Vite plugin of the site's own is written
into `vite.config.ts`.

## Unit and Family

A folder that has a door is called a unit. The door is the folder's `index.ts`
or `index.tsx` file. There are two kinds of unit.

| Kind      | Folder name                                                       | Example                                                                       |
|-----------|-------------------------------------------------------------------|-------------------------------------------------------------------------------|
| Component | It is the name of the component and starts with a capital letter. | `src/shared/ui/LoadingSpinner`                                                |
| Module    | It is in lower case and does one job.                             | `src/shared/seo`, `src/shared/i18n`, `src/shared/theme`, `src/shared/ai-chat` |

A folder without a door that groups units is called a family. `ui`, `errors`,
`blog`, `mdx` and `games` are the shared families. `src/local/layout` is the
site's layout family. A family may also hold the files its members share.

The folder of a component looks like this.

```text
src/shared/ui/LoadingSpinner/
├── index.tsx             The door
├── LoadingSpinner.tsx    The code of the component
├── LoadingSpinner.scss   Its style
├── lang.en.json          The English texts
└── lang.tr.json          The Turkish texts
```

Units follow these rules.

1. The door only exports. The code stands in the file that carries the component's name. The door lists what it gives by name and does not use `export *`.
2. Code outside a unit takes only the door. It does not take another file of the folder by its own path.
3. No second unit is opened inside a unit.
4. Every folder whose name starts with a capital letter has a door.
5. Every component that is taken from another folder stands inside a unit.

```ts
// Right: taken from the door.
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { SEO } from '@shared/seo';

// Wrong: the file behind the door is taken.
import LoadingSpinner from '@shared/ui/LoadingSpinner/LoadingSpinner';
import { SEO } from '@shared/seo/SEO';
```

A family has no door. Each component is taken from its own folder.

A page folder (`src/pages/...`) does not count as a unit. The page's `index.tsx`
file is the page itself and is called from the route table. The components in
the page's `components` folder follow the rules above.

`src/shared/lib` and `src/shared/styles` are modules without a door. Each file
in them is taken by its own name.

## Texts

The text a component writes to the screen stands in the component's own folder,
in one JSON file for each language (`lang.en.json`, `lang.tr.json`). The files
carry the same keys. There is no fallback language. A text that is missing in
one language, or left empty, fails the check.

A component reads its text with `useLang`. `useLang` returns the text in the
language the page is shown in.

```tsx
import { Loading } from '@carbon/react';
import { useLang } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';

const lang = { en, tr };

const LoadingSpinner: React.FC = () => {
  const t = useLang(lang);
  return <Loading description={t.loading} />;
};
```

In a text that carries a variable, the place of the variable is written as a
name in braces. `fill` puts the value in its place.

```ts
import { fill } from '@shared/i18n';

fill('Page {page} of {total}', { page: 2, total: 5 }); // 'Page 2 of 5'
```

Texts follow these rules.

1. A `lang.<language>.json` file is found only in the folder of a unit or of a page. Only the files of that folder read it.
2. There is no central translation file that gathers all the texts.
3. The text of a shared component does not name the site. A sentence that is specific to the site is given to the component by the site, as a prop.

The languages the application knows are written in
`src/shared/i18n/languages.json`. Each key of the file is a language. Under the
key stands the language's own name (`nativeName`).

```json
{
  "en": {
    "nativeName": "English"
  },
  "tr": {
    "nativeName": "Türkçe"
  }
}
```

The flag of a language is the SVG file in `src/shared/i18n/` that carries the
key of the language in its name (`flag.<language>.svg`).

The `Locale` type is derived from the keys of this file. The site is published
in all of these languages. The site's values name one of them: the default
language.

The chat component (`src/shared/ai-chat`) also carries Carbon's own interface
texts in its `lang` files, under the `carbon` group. The values in the English
file are a copy of the texts in the Carbon package. The command below checks
that the copy stays the same as the package. The packages must be installed for
the command.

```bash
npm run test:carbon-texts
```

## Steps

Every folder under `src/shared` is a module and stands on a step. A module takes
only from the steps below its own. It does not take from its own step or from
the steps above.

| Step | Modules                              |
|------|--------------------------------------|
| 1    | `i18n`, `lib`, `styles`              |
| 2    | `measurement`, `seo`, `theme`, `ui`  |
| 3    | `mdx`, `site`                        |
| 4    | `ai-chat`, `blog`, `errors`, `games` |

Example: `blog`, on the fourth step, may take from the `mdx` and `seo` modules.
`seo`, on the second step, may not take from the `theme` module, which stands on
the same step.

The step table is the `STEPS` list in `tools/scripts/test-structure/check.js`. A
new module is written into this list, and a module that is removed is taken out
of it. The modules are in the `shared` branch and the list is in the `tools`
branch. The site takes the new commits of the two branches together.

## The Site's Values

The values that are specific to the site stand in `src/local/site.json`. The
application and the build tools read the same file.

| Value                   | Meaning                                                                                                                                                                                              |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `url`                   | The address the site is published at.                                                                                                                                                                |
| `defaultLocale`         | The language an address that names no language is sent to. A page is served under its language (`/tr/…`, `/en/…`).                                                                                   |
| `timeZone`              | The time zone the dates in the content are written in. It is written by its IANA name (for example `Europe/Istanbul`).                                                                               |
| `unlistedRoutes`        | The routes that do not stand in the site map. The list may be empty.                                                                                                                                 |
| `themes`                | The light (`light`) and the dark (`dark`) theme. The values are Carbon theme names. The light theme is served on a first visit.                                                                      |
| `redirects`             | The addresses that are no page and lead to one, under `permanent` (308) and `temporary` (307). The value may be left out.                                                                            |
| `measurement`           | How visits are measured: the `token` of Cloudflare Web Analytics and the route of the page that says what is measured (`notice`). A site that leaves the value out measures nothing and asks nobody. |
| `contentSecurityPolicy` | The sources the site adds to the content security policy of its documents, by directive. The value may be left out.                                                                                  |

The application reads the file through `src/local/site.ts`. `site.ts` hands the
values to `knownSite` (`src/shared/site`), which holds the default language and
the theme names to the names the shared modules know, and the time zone to the
zones the runtime knows. A value that is not recognised stops the site at its
start, and the error message names the value. The build tools read the file with
`readSite` in `tools/scripts/lib/site.js`. Only the tools read the
`unlistedRoutes`, `redirects` and `contentSecurityPolicy` values. The build
stops when `unlistedRoutes` names an address that is no route of the site, and
when `redirects` sends a route away or leads to an address that is no route. It
also stops when the `notice` of `measurement` is no route.

The script of the measurement does not stand in a document. The application adds
it in the browser (`src/shared/measurement`), at the site's own address alone.
The worker writes into each document whether its visitor is asked first, by the
country of the request (`tools/scripts/lib/measurement.js`). Such a visitor sees
a question, and nothing is asked of Cloudflare before they accept.
`MeasurementChoice` in the footer opens the question again for everyone. In the
Cloudflare dashboard the site is set to *Enable with JS Snippet installation*:
with another setting Cloudflare adds a script of its own.

The worker sends every document with a content security policy
(`tools/scripts/lib/csp.js`). A script runs only when its tag carries the nonce
of the response, and what it loads is trusted with it. The policy is the same
on every site. A site adds the sources its pages need under
`contentSecurityPolicy`, by directive. This site adds the origin of the chat's
worker, the frame of Turnstile and `'wasm-unsafe-eval'`: the code blocks of the
blog are coloured by Shiki, whose engine is WebAssembly. A source written
`%NAME%` is the origin of the build variable `NAME`, so the address of the
worker is not written in the repository.

`index.html` carries no value of the site, it asks for them by name. The build
and the development server write the values in place of these names
(`tools/scripts/lib/shell.js`). The name shown on a home screen and the theme
colour come from the `short_name` and `theme_color` values in
`public/manifest.json`. The language is the site's default language.

The languages the site is published in are not written in this file. The site
is published in every language the shared modules know
(`src/shared/i18n/languages.json`). The languages are listed in the order of
that file. The alternate links and the site map write the languages in this
order, and `x-default` after them. In the application the list is `LOCALES`
(`src/shared/i18n/locale.ts`), and `readSite` gives the same list to the build
tools. If a `locales` value is found in `site.json`, the build stops.

A page is published under each language, at its route under the language's
name (`/tr/blog`, `/en/blog`). An address without a language is no page. The
default language (`defaultLocale`) decides where such an address is sent, the
`x-default` link, the language of the two `llms` texts at the root, and the
language of the "not found" page of an address without a language. Changing
the value changes these, and renames no file.

A content file stands once for each language and carries the language in its
name: `<name>.<language>.<ext>` (`index.tr.mdx`, `lang.en.json`,
`llms.tr.txt`). The file stands in the folder of the page, the post or the
unit it belongs to. A page's data stands in the page's `data` folder. A record
of identity is one file and holds every language as a block inside. The
records of identity are these: the `meta.json` of a page or of a post, the
site's `seo.json`, and `languages.json`. A built document carries its theme
and its language in its name (`index.white.tr.html`). No content file and no
built document says its language or its theme by leaving it out of its name.
The application binds the content files to the languages by these names.

The other files under `src/local` are these.

| File                  | What it holds                                                                                                                                                                                                        |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `seo/seo.json`        | The site's SEO identity: name, title, description, region, author, profiles and images. The file holds one block for each language. The address of the pages is taken from `site.json`, not from this file.          |
| `seo/config.ts`       | Joins the identity and the address and gives them to the SEO module.                                                                                                                                                 |
| `seo/schemas.ts`      | The structured data (JSON-LD) schemas of the pages.                                                                                                                                                                  |
| `brand/logo.svg`      | The drawing of the site's logo. The `npm run icons` command draws `public/assets/images/logo.png` from it.                                                                                                           |
| `brand/cover.ts`      | The design of the post covers: sizes, font sizes, colours and the place of the signature. The drawing of the signature is the `cover-signature.svg` file beside it. A site without posts does not need it.           |
| `llms/rules.ts`       | What the `llms` texts say where a page draws one of the site's own components. The text generator reads the file, the application does not. Only a site whose MDX draws such a component has it, this site has none. |
| `llms/lib/`           | The rules the `rules.ts` table binds, each in a file named by its tag. What the rules share stands under `_shared/`. The rules of the components every site has stand in the generator itself.                       |
| `llms/_template/`     | A start for the rules of a site: the table, four sample rules and what they share. How it is used is written at the head of its `rules.ts`. The generator does not read this folder.                                 |
| `layout/`             | The page layout: `MainLayout` and `Footer`.                                                                                                                                                                          |
| `nav.ts`              | The pages that stand in the menu.                                                                                                                                                                                    |
| `start.ts`            | What the site does once at its start. It loads the style sheets and writes the console lines.                                                                                                                        |
| `console-branding.ts` | The lines written to the console.                                                                                                                                                                                    |
| `styles/carbon.scss`  | Takes Carbon's base from `src/shared/styles` and lists the styles of the Carbon components the site renders.                                                                                                         |
| `styles/print.scss`   | The print style.                                                                                                                                                                                                     |

When you use a new Carbon component in a page or in a shared component, add its
style to the list in `styles/carbon.scss`. The order of the list is Carbon's own
order. The comment in the file describes the order.

## Structure Check

```bash
npm run test:structure
```

The command reads the files under `src/` and `base/entry/` as text and checks
thirteen rules. It runs on Node alone, the packages do not have to be installed.
Every push runs this check.

| No | Rule                                                                                           |
|----|------------------------------------------------------------------------------------------------|
| 1  | The shared modules take nothing from the site, and the site's own area nothing from the pages. |
| 2  | From outside a unit only its door is taken.                                                    |
| 3  | No unit stands inside a unit.                                                                  |
| 4  | A door only exports.                                                                           |
| 5  | A component taken from another folder stands inside a unit.                                    |
| 6  | Every language has its `lang.<language>.json` file, and the files carry the same keys.         |
| 7  | A folder whose name starts with a capital letter has a door.                                   |
| 8  | No text is read from a central bundle.                                                         |
| 9  | A shared module takes only from the steps below its own.                                       |
| 10 | A file named with a language stands once for each language.                                    |
| 11 | No name is a language alone, and none leaves the language out.                                 |
| 12 | A record of identity holds every language.                                                     |
| 13 | A file named with a language is taken as that language's.                                      |

If all the rules hold, the output ends with this line.

```text
[test-structure] 13 of 13 hold, 0 differ, 0 known in not-yet.json
```

If a rule does not hold, the command writes the file concerned together with the
reason and exits with a non-zero code.

```text
── 2. from outside a unit only its door is taken ─────────────────────
  ✗ src/pages/ai/index.tsx takes @shared/seo/SEO, past the door of src/shared/seo
```

The check reads the `import` lines by pattern. If it meets a project path it
cannot resolve, or a path that is built at run time, it fails the check. It
also fails if it finds in these folders a code file of a kind it does not read
(such as `.js` or `.css`). A glob (`import.meta.glob`) that reaches no file
fails the check as well.

The check reads the languages from the keys of
`src/shared/i18n/languages.json`. The sixth rule holds for this file as well:
every language carries the same fields, and no field is left empty.

The `not-yet.json` file beside the script is the list of the known violations,
and it is empty today. A violation that is not in the list fails the check. An
entry that is written in the list and is no longer found fails the check too.

## Adding a Component, a Module and a Language

In the steps that touch a shared file, the change is committed in the order given
under [Shared Branches](#shared-branches).

To add a shared component:

1. Put the component into a folder of its own under the family it belongs to (`src/shared/<family>/<Component>/`). The name of the folder is the name of the component.
2. Write the code into `<Component>.tsx` and the style into `<Component>.scss`.
3. Add the `index.tsx` door. The door only exports the component by name.
4. If the component has text, add the `lang.en.json` and `lang.tr.json` files and read the text with `useLang`.
5. Run `npm run test:structure`.

Put a component that only one page uses into that page's `components` folder,
and a component that belongs to the site's layout under `src/local/layout`. The
same rules apply.

If the body of a page draws a component of the site's own, the component's
`llms` rule is written under `src/local/llms`. The start is the
`src/local/llms/_template` folder: it holds the table, a sample of each of the
four kinds of rule, and how they are used.

To add a shared module:

1. Create the `src/shared/<module>/` folder and its `index.ts` door.
2. Write the module's step into the `STEPS` list.
3. Run `npm run test:structure`.

To add a language:

1. Add the language to `src/shared/i18n/languages.json` with its own name. Put the flag image at `src/shared/i18n/flag.<language>.svg` and write it into the table in `FlagIcon.tsx`.
2. Add the `lang.<language>.json` file to every folder that holds `lang` files and write the file into the `lang` table of the component. `npm run test:structure` shows the folders that are left without it.
3. Add the site's content in that language: the block of the language in the `src/local/seo/seo.json` identity file (it is bound to the identity in `src/local/seo/config.ts`) and in every `meta.json`, the content files of the pages, and the posts.
4. Run `npm run build`. The command starts with the type check. The type check shows the components, the pages and the tables whose text or content is missing in that language.

The language that is added is among the languages the site is published in by
itself. No change is needed in `site.json`. The list of languages stands in the
shared branch: a language added for one site is added for every site that takes
the branch.

The places below write the languages by name, and the two checks do not show
them. When a third language is added, they have to change as well.

1. The language link in the site's layout (`src/local/layout/MainLayout`) leads to the same page in the other one of two languages. Its label (`language.switchTo` in the layout's `lang` files) is the name of that one language.
2. The chat component (`src/shared/ai-chat`) maps the language name by hand for Carbon's date and number format.
3. The tool that generates the `llms` texts of the pages (`tools/agentic-data-builder`) carries one template file for each language (`templates/template.<language>.md`), and one sentence in each language for the chat block and for the game. The template has a place for one other language, and `npm run test:worker` expects a line for each of them. The tool that gathers all pages into one file (`tools/scripts/build-llms.js`) also writes its header in the two languages.
4. The two logos of the home page (`KaratayLogo` and `ArtekBilingualLogo` under `src/pages/home/components`) draw their wordmark and their slogan for `tr` and `en`. In another language they stay without it.
5. The chat's worker, which stands in a branch of its own (`workers/ai-worker`), knows the two languages, the address of the site's text in each, and its own messages in each.
