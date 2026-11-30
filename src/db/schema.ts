import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  primaryKey,
  index,
  jsonb,
} from "drizzle-orm/pg-core";

/* ---------- Better Auth tables ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("reader"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ---------- Content ---------- */

export const category = pgTable("category", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull(),
  /** Full path, e.g. "recipe/diet/vegan". Matches the old WordPress URL. */
  path: text("path").notNull().unique(),
  name: text("name").notNull(),
  parentPath: text("parent_path"),
  description: text("description"),
});

export const post = pgTable(
  "post",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    /** Markdown body */
    content: text("content").notNull().default(""),
    image: text("image"),
    imageAlt: text("image_alt"),
    kind: text("kind").notNull().default("recipe"), // recipe | article
    /** post | page (WordPress-style content types) */
    type: text("type").notNull().default("post"),
    prepMinutes: integer("prep_minutes"),
    cookMinutes: integer("cook_minutes"),
    servings: text("servings"),
    status: text("status").notNull().default("published"), // draft | pending | published | trash
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),

    /* ---- SEO (field names mirror the Rank Math meta used by the n8n pipeline) ---- */
    /** rank_math_primary_keyword */
    focusKeyword: text("focus_keyword"),
    /** rank_math_secondary_keyword(s), comma separated */
    secondaryKeywords: text("secondary_keywords"),
    /** rank_math_title */
    seoTitle: text("seo_title"),
    /** rank_math_description */
    metaDescription: text("meta_description"),
    /** rank_math_canonical_url (blank = the post URL) */
    canonicalUrl: text("canonical_url"),
    /** rank_math_robots */
    robots: text("robots").notNull().default("index,follow"),
    /** rank_math_facebook_* / rank_math_twitter_* (blank = SEO title/description/featured image) */
    ogTitle: text("og_title"),
    ogDescription: text("og_description"),
    ogImage: text("og_image"),
    /** auto | Recipe | Article | BlogPosting | NewsArticle | none */
    schemaType: text("schema_type").notNull().default("auto"),
    /** Show the automatic table of contents on this post */
    showToc: boolean("show_toc").notNull().default(true),
    /** Cached 0-100 score from src/lib/seo/analyze.ts, refreshed on every save */
    seoScore: integer("seo_score"),
    seoCheckedAt: timestamp("seo_checked_at"),
  },
  (t) => [
    index("post_status_published_idx").on(t.status, t.publishedAt),
    index("post_type_status_idx").on(t.type, t.status),
  ],
);

export const postCategory = pgTable(
  "post_category",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.categoryId] })],
);

export const tag = pgTable("tag", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const postTag = pgTable(
  "post_tag",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] })],
);

/**
 * Media library. Files that shipped with the site live in /public and only
 * have a `url`. Uploads made in the admin are stored in the database
 * (base64 in `data`) so they work on serverless hosts without a disk, and
 * are served from /media/<id>/<filename>.
 */
export const media = pgTable("media", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  filename: text("filename").notNull(),
  url: text("url").notNull().unique(),
  mime: text("mime").notNull(),
  size: integer("size").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  title: text("title").notNull().default(""),
  caption: text("caption").notNull().default(""),
  data: text("data"),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Saved versions of a post. `autosave` rows are overwritten while typing. */
export const revision = pgTable(
  "revision",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    autosave: boolean("autosave").notNull().default(false),
    title: text("title").notNull(),
    /** Full editor payload (content, excerpt, SEO fields, categories, tags…) */
    data: jsonb("data").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("revision_post_idx").on(t.postId, t.createdAt)],
);

/** Redirect manager (like Rank Math → Redirections). */
export const redirect = pgTable("redirect", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  source: text("source").notNull().unique(),
  destination: text("destination").notNull(),
  code: integer("code").notNull().default(301),
  enabled: boolean("enabled").notNull().default(true),
  hits: integer("hits").notNull().default(0),
  lastHitAt: timestamp("last_hit_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Affiliate products. Insert into a post with [product id="N"]; the block's
 * look (layout, colours, button text, badge) is designed per product.
 */
export const product = pgTable("product", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  image: text("image"),
  imageAlt: text("image_alt"),
  description: text("description").notNull().default(""),
  price: text("price"),
  rating: text("rating"),
  pros: text("pros").notNull().default(""),
  cons: text("cons").notNull().default(""),
  buttonText: text("button_text").notNull().default("Check price"),
  badge: text("badge"),
  /** horizontal | vertical | compact */
  layout: text("layout").notNull().default("horizontal"),
  buttonColor: text("button_color").notNull().default("#184906"),
  accentColor: text("accent_color").notNull().default("#f9c30c"),
  /** Adds rel="sponsored nofollow" (recommended for affiliate links) */
  sponsored: boolean("sponsored").notNull().default(true),
  clicks: integer("clicks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Site settings, like wp_options. */
export const option = pgTable("option", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Post = typeof post.$inferSelect;
export type Tag = typeof tag.$inferSelect;
export type Media = typeof media.$inferSelect;
export type Revision = typeof revision.$inferSelect;
export type Redirect = typeof redirect.$inferSelect;
export type Product = typeof product.$inferSelect;
export type Category = typeof category.$inferSelect;
