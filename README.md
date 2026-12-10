# The Autism Family Table

A free, static website for families living with autism. Stephen Babcock, a Texas dad, asked for a place where families help their own: a community table, a job board, a directory of businesses owned by autism families, a guide for every state, and a plain path for people who just got the news. The site is dedicated to his son Luke. Luke's private life stays off the site.

The name means family: we help our own. The About page explains it.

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
site.config.json     Public URL and the shared board settings. Change, then rebuild.
build.mjs            Generates docs/ from the content files. No dependencies.
content/             States, articles, glossary, checklists, Texas links, seed posts.
src/css, src/js      Styles and browser scripts. Copied into docs/ on build.
src/assets           Logo, seal, favicon, self-hosted fonts, social image.
docs/                The site GitHub Pages should publish. Safe to regenerate.
scripts/preview.sh   Local server at the /autism-family-table/ prefix.
scripts/check-links.mjs
supabase/schema.sql  Tables, checks, and row level security for the shared board.
```

Type is Georgia for headlines and the system sans for text. No web fonts are downloaded, so the pages stay fast and do not jump when a font arrives.

## Build and preview

You need Node.js 18 or newer. No packages are installed for the site itself.

```bash
node build.mjs
bash scripts/preview.sh
```

Open `http://127.0.0.1:8765/autism-family-table/`.

Built links start with `/autism-family-table/` because `siteUrl` in `site.config.json` is `https://xustevexu.github.io/autism-family-table`. The preview script serves the `docs` folder at that prefix. If you change `siteUrl`, rebuild, and preview from a matching prefix (or from `/` if the URL has no path).

## How the community, jobs, and businesses work

The boards run in one of two modes, chosen when the site is built.

**Device-only mode (current).** `sharedBoard` in `site.config.json` is empty. A post, reply, job, or business someone adds stays in their own browser. Other families cannot see it. The pages say so in plain words. This is what the live site does today.

**Shared mode.** Once a free Supabase project exists and its address and public key are in `sharedBoard`, the same pages read and write a shared database straight from the browser. Every visitor sees the same posts, replies, jobs, and listings. No account is needed to post. The page wording, button labels, privacy page, and contact form switch automatically on the next build.

In both modes:

- Welcome posts on the community page are part of the site. Everyone sees them. Replies are turned off on them.
- Search, filters, Hide, "I'm with you," checklist ticks, and the emergency card stay on the visitor's device. The emergency card is never uploaded.
- The forms refuse Social Security numbers and long ID or card numbers. Listings refuse cure claims. The database repeats those checks, so a script that skips the page still cannot save them.
- The site does not collect passwords, payment cards, or government IDs. No personal email address is published.

### Turn on the shared board (free)

1. Create a free project at [supabase.com](https://supabase.com/) (Free plan, no card needed). Pick a region near Texas.
2. In the project, open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and run it. It is safe to run again.
3. Open **Project Settings, API Keys**. Copy the **Project URL** and the **publishable key** (`sb_publishable_...`). The legacy `anon` key also works. Never copy the secret or `service_role` key. The build refuses to run if you paste one.
4. Put them in `site.config.json`:

   ```json
   "sharedBoard": {
     "supabaseUrl": "https://YOUR-PROJECT.supabase.co",
     "supabasePublishableKey": "sb_publishable_..."
   }
   ```

5. Run `node build.mjs`, preview, post a test, then commit and push `docs/`.

The publishable key is meant to be public. What protects the data is row level security in `schema.sql`:

| Table | Visitors can read | Visitors can add | Visitors can change or delete |
| --- | --- | --- | --- |
| `posts` | rows where `hidden` is false | yes, with length, topic, and privacy checks | no |
| `replies` | visible replies on visible posts | yes, only on a visible post | no |
| `jobs` | rows where `hidden` is false | yes, with type, privacy, and no-cure checks | no |
| `businesses` | rows where `hidden` is false | yes, website must be http(s) | no |
| `contact_messages` | **no** | yes | no |

Visitors can only fill the columns a form has. The database sets `id`, `created_at`, `hidden`, and `handled`, so nobody can back-date, pin, or un-hide a row.

### Spam without accounts

- Every form has a hidden "leave this box empty" field. People never see it. Simple bots fill it, and the page then quietly throws the submission away.
- A form sent less than three seconds after the page opened is asked to try again.
- The database caps how many rows the whole public can add (30 posts, jobs, or listings per 10 minutes per table, 60 replies per 10 minutes, 20 contact messages per hour) and rejects the exact same text twice in one day.

### Moderation and messages

- **Take a post down:** Supabase dashboard, **Table Editor**, open `posts` (or `replies`, `jobs`, `businesses`), set `hidden` to `true`. It disappears for everyone. Deleting the row also works.
- **Read contact messages:** Table Editor, `contact_messages`. Set `handled` to `true` when done. Only signed-in project owners can see this table.
- The free plan pauses a project after about a week with no activity. Data is kept, and you can restore it from the dashboard. While it is paused, the pages show a friendly "could not be reached" note and the welcome posts still work.

### Local test of shared mode

`AM_SUPABASE_URL` and `AM_SUPABASE_KEY` override `sharedBoard` for one build, for testing only. `scripts/browser-test.mjs` runs the device-only checks by default, and the shared checks with `SHARED=1` against a build made with a test backend.

### Contact form

In shared mode the contact form saves the message to `contact_messages`, where only the project owner can read it. In device-only mode it prepares a note the visitor can copy, and nothing is sent. `contactEmail` in `site.config.json` stays empty on purpose so no personal address is published.

## Add an article or fix a link

1. Articles live in `content/articles.js`. Follow the block shape already there (`p`, `h2`, `ul`, `ol`, `note`). Internal links look like `[New here](/newcomer/)`. The build adds the site prefix.
2. Glossary entries live in `content/glossary.js`. Checklists live in `content/checklists.js`.
3. State phones and early-intervention sites live in `content/states.js`. Texas-only links live in `content/texas.js`. National links live in `content/national.js`. Only add a URL you have opened on the organization's own site.
4. Run `node build.mjs`. The build refuses to finish if a page has an em dash, more than one `h1`, or the placeholder text "lorem ipsum", or if `sharedBoard` holds a secret key.
5. Commit `docs/` as well as `content/`, so GitHub Pages does not need a build step.

## Deploy free on GitHub Pages

1. Create a public GitHub repository. GitHub Pages on a private repo can require a paid plan, so use a public repo if the goal is zero cost.
2. Push this project, including the `docs` folder.
3. In the repository, open Settings, then Pages. Set the source to the branch you pushed, folder **`/docs`**.
4. Set `siteUrl` in `site.config.json` to the Pages address GitHub shows you, then run `node build.mjs` again and push `docs`. Canonical links, the sitemap, and Open Graph URLs are built from `siteUrl`.
   - A project site looks like `https://YOUR_NAME.github.io/autism-family-table`.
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
