import { NextResponse } from "next/server";
import { authorizeArticles, canEditArticle } from "@/lib/admin-auth";
import { readArticle, deleteArticle, validSlug } from "@/lib/posts-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string }> };
export async function GET(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const post = readArticle(slug);
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!post.meta.published) {
    const auth = await authorizeArticles(req);
    if (auth.denied) return auth.denied;
    if (!canEditArticle(auth.actor, post)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(post, { headers: { "Cache-Control": "no-store" } });
}
export async function DELETE(req: Request, ctx: Ctx) {
  const auth = await authorizeArticles(req, "manage"); if (auth.denied) return auth.denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug) || !readArticle(slug)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  deleteArticle(slug); return NextResponse.json({ ok: true });
}
