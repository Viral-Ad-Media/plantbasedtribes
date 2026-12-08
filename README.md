# Plant Based Tribes

The plantbasedtribes.com site, rebuilt from scratch with **Next.js 15 (App Router)**, **Tailwind CSS v4**, **Neon Postgres** (via Drizzle ORM) and **Better Auth**.

It replaces the old WordPress site. The old site's backup was compromised with malware, so **no PHP, plugins or database from it were reused**. Only the following were recovered:

- the URL structure (all post slugs and category paths match the old site, so existing links and search rankings keep working)
- 91 post images (each checked to be a real image file) in `public/images/`
- the logo, brand colours (`#184906` green, `#F9C30C` yellow) and Poppins font

The original post text was not in the backup, so all 63 posts in `content/posts/` were **newly written**. Review them before launch, especially the nutrition articles.

## Features

- Recipe and article pages at the old URLs (`/lentil-soup`, `/category/recipe/diet/vegan`, …) with Recipe/Article JSON-LD for search engines
- Home page, recipe index, category pages with sub-categories, search, tips and about pages
- `sitemap.xml` and `robots.txt` generated from the database
- Email and password accounts (Better Auth)
- A WordPress-style admin at `/admin` (see below)

## Admin dashboard

The admin at `/admin` follows the familiar WordPress layout: a dark sidebar, list tables with bulk actions and a two-column editor. It is original code, not WordPress.

- **Posts and Pages:** list tables with search, status filters, bulk edit (status, categories, tags) and trash. The editor has Publish, Categories, Tags, Featured image and Table of contents boxes, an autosave every 30 seconds and full revision history with compare and restore.
- **Block extras:** toolbar buttons insert galleries, columns, buttons, embeds and affiliate products as shortcodes (`[gallery]`, `[columns][col]…[/col][/columns]`, `[button]`, `[embed]`, `[product id="…"]`).
- **Products:** affiliate products with image, link, price, rating, pros and cons, badge, colours and three layouts, with a live preview. Clicks go through `/go/<id>` and are counted.
- **Media:** drag-and-drop uploads (photos are resized in the browser, so large files work), crop, rotate and alt text.
- **Categories, Tags, Users** (Administrator, Editor, Author, Contributor, Subscriber) and **Profile**.
- **Appearance:** header and footer menus, and widgets (announcement bar, footer columns).
- **SEO:** a Rank Math-style panel on every post with focus and secondary keywords, SEO title, meta description, slug, robots, canonical, schema type and social previews, plus a 0-100 score with 24 checks. **Posts scoring below the publish threshold (80 by default) cannot be published**; they are saved as drafts or sent for review. The SEO page audits every post, and Redirections manages 301/302/410 rules.
- **Tools:** JSON export and import, including WordPress WXR files (Rank Math meta is mapped across).
- **Password reset** at `/forgot-password`. Set `RESEND_API_KEY` to send emails; otherwise the link is printed in the server log.

Check every post's SEO score without a database:

```bash
npm run seo:audit                 # all posts, lowest first; exits 1 if any are below 80
npm run seo:audit -- --verbose    # also lists the failing checks
npm run seo:audit -- lentil-soup  # one post
```

## Getting started

1. Create a Neon project and copy the **pooled** connection string.
2. `cp .env.example .env` and fill in `DATABASE_URL` and `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
3. Install and set up the database:

   ```bash
   npm install
   npm run db:migrate   # creates the tables
   npm run db:seed      # loads categories and the 63 posts
   npm run dev
   ```

4. Sign up at `/sign-up`, then make yourself an admin:

   ```bash
   npm run make-admin -- you@example.com
   ```

5. Optionally set `DISABLE_SIGNUP=true` to close public registration.

## Deploying (Vercel)

Import the repo in Vercel, add the environment variables from `.env.example` (set `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to `https://plantbasedtribes.com`), and deploy. Run `npm run db:migrate` and `npm run db:seed` once against the production database.

## Content

- `content/posts/*.md`: post bodies with frontmatter (`title`, `excerpt`, `kind`, `prep`, `cook`, `servings`, `categories`, and the SEO fields `focusKeyword`, `secondaryKeywords`, `seoTitle`, `metaDescription`, `imageAlt`, `tags`). Every post currently scores 92 or higher.
- `src/db/seed-data.json`: slugs, images and categories recovered from the old sitemaps

Re-running `npm run db:seed` overwrites posts with the Markdown files, so once you start editing in `/admin`, treat the database as the source of truth.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
