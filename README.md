# Autism Mafia

A free, static website for families living with autism. Stephen Babcock, a Texas dad, asked for a place where families help their own: a community table, a job board, a directory of businesses owned by autism families, a guide for every state, and a plain path for people who just got the news. The site is dedicated to his son Luke. Luke's private life stays off the site.

The name means loyalty. It does not mean a criminal organization. The About page says that out loud.

This is general information and neighbor-to-neighbor support. It is not medical, legal, educational, or financial advice, and it is not a crisis service. In the United States, call or text 988 if you are in crisis. Call 911 if danger is immediate.

## What is on the site

| Page | Path |
| --- | --- |
| Home | `/` |
| About, dedicated to Luke | `/about/` |
| Community (The Table) | `/community/` |
| Community guidelines | `/community/guidelines/` |
| Job board | `/jobs/` |
| Family business directory | `/directory/` |
| State guide index | `/resources/` |
| One page per state, plus DC | `/resources/texas/` and the other 50 |
| Newcomer guide | `/newcomer/` |
| Article library | `/library/` |
| Eight original articles | `/library/first-weeks/` and the rest |
| Glossary | `/glossary/` |
| Tool index | `/tools/` |
| Printable checklists | `/checklists/` |
| Emergency card | `/tools/emergency-card/` |
| Sensory life | `/sensory/` |
| Siblings | `/siblings/` |
| Turning 18 | `/transition/` |
| ABLE accounts, trusts, SSI | `/finances/` |
| Crisis | `/crisis/` |
| Contact | `/contact/` |
| Privacy | `/privacy/` |
| Search | `/search/` |

Texas is the long page, because the family lives there: ECI, LIDDA and waiver interest lists, TEA special education and the age-14 transition rule, Texas Education Freedom Accounts, vocational rehabilitation, parent centers, Disability Rights Texas, and related official pages.

State early-intervention phone numbers come from CDC's "Learn the Signs. Act Early." list, reviewed by CDC on February 17, 2026. Program websites come from the ECTA Center Part C list, current as of December 8, 2026. If a page moves, start from those two lists. Do not invent a replacement URL.

## Project layout

```
site.config.json     Public URL. Change this, then rebuild.
build.mjs            Generates docs/ from the content files. No dependencies.
content/             States, articles, glossary, checklists, Texas links, seed posts.
src/css, src/js      Styles and browser scripts. Copied into docs/ on build.
src/assets           Logo, seal, favicon, self-hosted fonts, social image.
docs/                The site GitHub Pages should publish. Safe to regenerate.
scripts/preview.sh   Local server at the /autism-mafia/ prefix.
scripts/check-links.mjs
```

Type is Georgia for headlines and the system sans for text. No web fonts are downloaded, so the pages stay fast and do not jump when a font arrives.

## Build and preview

You need Node.js 18 or newer. No packages are installed for the site itself.

```bash
node build.mjs
bash scripts/preview.sh
```

Open `http://127.0.0.1:8765/autism-mafia/`.

Built links start with `/autism-mafia/` because `siteUrl` in `site.config.json` is `https://stephen-babcock.github.io/autism-mafia`. The preview script serves the `docs` folder at that prefix. If you change `siteUrl`, rebuild, and preview from a matching prefix (or from `/` if the URL has no path).

## How the community, jobs, and businesses work

There is no paid backend and no accounts.

- Welcome posts on the community page are part of the site. Everyone sees them.
- A post, reply, job, or business you add is saved in **this browser only**, using `localStorage`. Another device cannot see it. Clearing site data deletes it. Export the JSON file first if you want a copy.
- Search, filters, hide, support, checklist ticks, and the emergency card also stay on the device. The emergency card is never uploaded. Do not put a Social Security number on it.
- To publish something for every visitor, export the JSON and add it to the matching file, then rebuild and redeploy:
  - `docs/data/community.json`
  - `docs/data/jobs.json`
  - `docs/data/businesses.json`
- Shared jobs and businesses are a JSON array. Shared community posts live under `{ "posts": [ ... ] }`. Keep the shape the export uses. Do not publish a post that names a child in full, includes a photo, or asks people for money.
- The contact form does **not** send mail. It prepares a note you can copy. Nothing is transmitted to a server. If you later want a public inbox, set `contactEmail` in `site.config.json` and rebuild. The button will open the visitor's own email app. Still no form backend.
- The site does not collect passwords, payment cards, or government IDs. The guidelines ask people not to post children's full names, schools, photos, or medical records.

A free shared option later, if you want a live thread instead of a published JSON file: [giscus](https://giscus.app/) uses GitHub Discussions and costs nothing. It is not embedded here, because it needs a public GitHub repo and a Discussions setup you control. Turn it on only after you have read its privacy notes. Until then, the browser board plus the JSON files are the working system.

## Add an article or fix a link

1. Articles live in `content/articles.js`. Follow the block shape already there (`p`, `h2`, `ul`, `ol`, `note`). Internal links look like `[New here](/newcomer/)`. The build adds the site prefix.
2. Glossary entries live in `content/glossary.js`. Checklists live in `content/checklists.js`.
3. State phones and early-intervention sites live in `content/states.js`. Texas-only links live in `content/texas.js`. National links live in `content/national.js`. Only add a URL you have opened on the organization's own site.
4. Run `node build.mjs`. The build refuses to finish if a page has an em dash, more than one `h1`, or the placeholder text "lorem ipsum".
5. Commit `docs/` as well as `content/`, so GitHub Pages does not need a build step.

## Deploy free on GitHub Pages

1. Create a public GitHub repository. GitHub Pages on a private repo can require a paid plan, so use a public repo if the goal is zero cost.
2. Push this project, including the `docs` folder.
3. In the repository, open Settings, then Pages. Set the source to the branch you pushed, folder **`/docs`**.
4. Set `siteUrl` in `site.config.json` to the Pages address GitHub shows you, then run `node build.mjs` again and push `docs`. Canonical links, the sitemap, and Open Graph URLs are built from `siteUrl`.
   - A project site looks like `https://YOUR_NAME.github.io/autism-mafia`.
   - A user site (`YOUR_NAME.github.io`, publishing from a repo named `YOUR_NAME.github.io`) looks like `https://YOUR_NAME.github.io` with no path. Use that exact origin as `siteUrl`.
5. Visit a state page, the community page, and a checklist. Confirm the CSS loads. If you see unstyled HTML, `siteUrl` does not match the folder Pages is using.

`docs/.nojekyll` is included so GitHub Pages will not run Jekyll.

There is a `404.html` for unknown addresses.

## A free address, without buying a domain

Do not buy a domain for this. GitHub's `github.io` address is free, works with HTTPS, and is enough.

GitHub Pages will also attach a domain you already control, at no charge from GitHub. That only helps if someone already owns a name. It is not a reason to purchase one.

Some communities give away a subdomain after an application, for example [eu.org](https://eu.org/) for individuals and nonprofits. Approval is not guaranteed, it can take a long time, and the name is still pointed at GitHub Pages the same way as any other host. The reliable free setup is the `github.io` address.

Avoid "free domain" registrars that have shut down or resold names. A name that disappears is worse than a long `github.io` URL.

## Privacy and children

Read `docs` page `/privacy/` and `/community/guidelines/`. The short version: nicknames, no photos of kids, no records, no IDs. The emergency card is a printer tool.

## Credits

Built for Stephen Babcock and dedicated to Luke. Early intervention contacts: CDC and the ECTA Center, linked on every state page. Parent centers: Center for Parent Information and Resources. Crisis line: 988.
