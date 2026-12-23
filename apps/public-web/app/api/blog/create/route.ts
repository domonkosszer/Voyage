import { NextResponse } from "next/server";
import slugify from "slugify";
import { authorizeArticles, canManageArticles } from "@/lib/admin-auth";
import { articleInput, readArticle, saveArticle, saveCover, validSlug } from "@/lib/posts-store";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const auth = await authorizeArticles(req, "write"); if (auth.denied) return auth.denied;
  try {
    const fd = await req.formData();
    const title = fd.get("title");
    if (typeof title !== "string") throw new Error("Title required");
    const slug = slugify(title, { lower: true, strict: true });
    if (!validSlug(slug)) throw new Error("Invalid slug");
    if (readArticle(slug)) return NextResponse.json({ error: "Slug already exists" }, { status: 409 });
    const data: Record<string, unknown> = { slug };
    for (const key of ["title", "date", "excerpt", "category", "seoTitle", "seoDescription", "content", "design"]) { const v = fd.get(key); if (v !== null) data[key] = v; }
    data.published = fd.get("published") === "true";
    const article = articleInput(data);
    if (article.meta.published && !canManageArticles(auth.actor)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    article.meta.author = auth.actor.username;
    const cover = fd.get("cover");
    if (cover instanceof File && cover.size && (!cover.type.startsWith("image/") || cover.size > 5 * 1024 * 1024)) throw new Error("Invalid cover");
    saveArticle(article, undefined, true);
    if (cover instanceof File && cover.size) await saveCover(slug, cover);
    return NextResponse.json({ slug }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: (error as NodeJS.ErrnoException).code === "EEXIST" ? 409 : 400 }); }
}
