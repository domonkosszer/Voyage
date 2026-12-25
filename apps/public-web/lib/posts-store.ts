import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import sharp from "sharp";
import {
  DEFAULT_ARTICLE_DESIGN,
  sanitizeArticleDesign,
  type ArticleDesign,
} from "./article-design.ts";

export type Article = {
  slug: string;
  meta: {
    title: string;
    date: string;
    excerpt: string;
    category: string;
    image?: string;
    seoTitle: string;
    seoDescription: string;
    published: boolean;
    author?: string;
    submitted: boolean;
  };
  content: string;
  design: ArticleDesign;
};

export const postsRoot = () => process.env.POSTS_DIR || path.join(process.cwd(), "content", "posts");
const legacyRoot = () => path.join(process.cwd(), "public", "content", "posts");
export const validSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 100;
const dirFor = (slug: string, root: string) => {
  if (!validSlug(slug)) throw new Error("Invalid slug");
  return path.join(root, slug);
};

function safeDir(slug: string, root: string) {
  const dir = dirFor(slug, root);
  try {
    if (!fs.lstatSync(dir).isDirectory()) throw new Error("Invalid post directory");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  return dir;
}

function postFile(slug: string, root: string): string | null {
  const dir = safeDir(slug, root);
  if (!dir) return null;
  const files = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && (/^\d{4}-\d{2}-\d{2}\.mdx$/.test(e.name) || e.name === "index.mdx"));
  const selected = files.sort((a, b) => b.name.localeCompare(a.name))[0];
  return selected ? path.join(dir, selected.name) : null;
}

function readDesignFile(dir: string): ArticleDesign {
  const file = path.join(dir, "design.json");
  try {
    if (!fs.existsSync(file)) return DEFAULT_ARTICLE_DESIGN;
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return sanitizeArticleDesign(raw, DEFAULT_ARTICLE_DESIGN);
  } catch {
    return DEFAULT_ARTICLE_DESIGN;
  }
}

export function readArticle(slug: string, root = postsRoot()): Article | null {
  const file = postFile(slug, root) || (root === postsRoot() && !process.env.POSTS_DIR ? postFile(slug, legacyRoot()) : null);
  if (!file) return null;
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const text = (v: unknown) => (v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
  const design = readDesignFile(path.dirname(file));
  return {
    slug,
    content,
    design,
    meta: {
      title: text(data.title) || slug,
      date: text(data.date) || "1970-01-01",
      excerpt: text(data.excerpt),
      category: text(data.category),
      image: /^\.\/cover\.(?:webp|png|jpg|jpeg)$/.test(text(data.image)) ? text(data.image) : undefined,
      seoTitle: text(data.seoTitle),
      seoDescription: text(data.seoDescription),
      published: data.published !== false && data.published !== "false",
      author: typeof data.author === "string" && data.author.trim() ? data.author : undefined,
      submitted: data.submitted === true,
    },
  };
}

export function listArticles(root = postsRoot(), publishedOnly = false): Article[] {
  const roots = root === postsRoot() && !process.env.POSTS_DIR ? [root, legacyRoot()] : [root];
  const names = [
    ...new Set(
      roots.flatMap((dir) =>
        fs.existsSync(dir)
          ? fs
              .readdirSync(dir, { withFileTypes: true })
              .filter((e) => e.isDirectory() && validSlug(e.name))
              .map((e) => e.name)
          : []
      )
    ),
  ];
  return names
    .flatMap((slug) => {
      try {
        const post = readArticle(slug, root);
        return post && (!publishedOnly || post.meta.published) ? [post] : [];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.meta.date.localeCompare(a.meta.date));
}

export function articleInput(raw: unknown, previous?: Article): Article {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid article");
  const value = raw as Record<string, unknown>;
  const field = (name: string, fallback = "") => {
    const v = value[name] === undefined ? fallback : value[name];
    if (typeof v !== "string" || v.length > (name === "content" ? 200000 : 500)) throw new Error(`Invalid ${name}`);
    return v.trim();
  };
  const title = field("title", previous?.meta.title);
  const date = field("date", previous?.meta.date || new Date().toISOString().slice(0, 10));
  if (
    !title ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Title and valid publish date required");
  }
  const published = value.published === undefined ? (previous?.meta.published ?? false) : value.published;
  if (typeof published !== "boolean") throw new Error("Invalid publication status");
  const slug = previous?.slug || field("slug");
  if (!validSlug(slug)) throw new Error("Invalid slug");
  const submitted = value.submitted === undefined ? (previous?.meta.submitted ?? false) : value.submitted;
  if (typeof submitted !== "boolean") throw new Error("Invalid submission status");

  let rawDesign = value.design;
  if (typeof rawDesign === "string" && rawDesign.trim()) {
    try {
      rawDesign = JSON.parse(rawDesign);
    } catch {
      throw new Error("Invalid design JSON");
    }
  }
  const design = sanitizeArticleDesign(rawDesign, previous?.design ?? DEFAULT_ARTICLE_DESIGN);

  return {
    slug,
    content: field("content", previous?.content),
    design,
    meta: {
      title,
      date,
      published,
      submitted,
      author: previous?.meta.author,
      excerpt: field("excerpt", previous?.meta.excerpt),
      category: field("category", previous?.meta.category),
      seoTitle: field("seoTitle", previous?.meta.seoTitle),
      seoDescription: field("seoDescription", previous?.meta.seoDescription),
      image: previous?.meta.image,
    },
  };
}

export function saveArticle(article: Article, root = postsRoot(), creating = false) {
  const dir = dirFor(article.slug, root);
  if (creating) {
    if (readArticle(article.slug, root)) throw new Error("Slug already exists");
    fs.mkdirSync(root, { recursive: true });
    fs.mkdirSync(dir, { recursive: false });
  } else if (!readArticle(article.slug, root)) {
    throw new Error("Post not found");
  }
  const existing = !creating && postFile(article.slug, root);
  const oldFile = !creating && !existing && root === postsRoot() && !process.env.POSTS_DIR ? postFile(article.slug, legacyRoot()) : null;
  if (oldFile) {
    fs.mkdirSync(root, { recursive: true });
    fs.mkdirSync(dir, { recursive: false });
    const image = article.meta.image?.slice(2);
    if (image && /^cover\.(?:jpg|jpeg|png|webp)$/.test(image)) {
      fs.copyFileSync(path.join(legacyRoot(), article.slug, image), path.join(dir, image));
    }
  }
  const file = existing || path.join(dir, oldFile ? path.basename(oldFile) : `${article.meta.date}.mdx`);
  const { title, date, excerpt, category, image, seoTitle, seoDescription, published, author, submitted } = article.meta;
  const raw = matter.stringify(`\n${article.content}\n`, {
    title,
    date,
    excerpt,
    category,
    ...(image ? { image } : {}),
    seoTitle,
    seoDescription,
    published,
    ...(author ? { author } : {}),
    submitted,
  });
  const temp = path.join(dir, `.article-${process.pid}-${Math.random().toString(36).slice(2)}.tmp`);
  try {
    fs.writeFileSync(temp, raw, { flag: "wx" });
    fs.renameSync(temp, file);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }

  // Persist sanitized design.json atomically alongside the MDX file
  const designFile = path.join(dir, "design.json");
  const sanitizedDesign = sanitizeArticleDesign(article.design, DEFAULT_ARTICLE_DESIGN);
  const designTemp = path.join(dir, `.design-${process.pid}-${Math.random().toString(36).slice(2)}.tmp`);
  try {
    fs.writeFileSync(designTemp, `${JSON.stringify(sanitizedDesign, null, 2)}\n`, { flag: "wx" });
    fs.renameSync(designTemp, designFile);
  } finally {
    if (fs.existsSync(designTemp)) fs.unlinkSync(designTemp);
  }

  if (oldFile) fs.rmSync(path.dirname(oldFile), { recursive: true });
}

export function deleteArticle(slug: string, root = postsRoot()) {
  if (!readArticle(slug, root)) throw new Error("Post not found");
  if (safeDir(slug, root)) fs.rmSync(dirFor(slug, root), { recursive: true });
  else if (root === postsRoot() && !process.env.POSTS_DIR && safeDir(slug, legacyRoot())) {
    fs.rmSync(dirFor(slug, legacyRoot()), { recursive: true });
  }
}

export async function saveCover(slug: string, file: File, root = postsRoot()) {
  let dir = safeDir(slug, root);
  if (!dir && readArticle(slug, root)) {
    saveArticle(readArticle(slug, root)!, root);
    dir = safeDir(slug, root);
  }
  if (!dir || !readArticle(slug, root)) throw new Error("Post not found");
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024 || file.size === 0) {
    throw new Error("Invalid image (max 5 MB)");
  }
  const buffer = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()
    .resize({ width: 1920, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const temp = path.join(dir, `.cover-${process.pid}.tmp`);
  try {
    fs.writeFileSync(temp, buffer, { flag: "wx" });
    fs.renameSync(temp, path.join(dir, "cover.webp"));
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
  const article = readArticle(slug, root)!;
  article.meta.image = "./cover.webp";
  saveArticle(article, root);
  return article;
}
