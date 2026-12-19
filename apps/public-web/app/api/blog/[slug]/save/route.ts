import { NextResponse } from "next/server";
import { authorizeArticles, canEditArticle, canManageArticles } from "@/lib/admin-auth";
import { articleInput, readArticle, saveArticle, saveCover, validSlug } from "@/lib/posts-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string }> };
export async function GET(req: Request, ctx: Ctx) {
  const auth = await authorizeArticles(req); if (auth.denied) return auth.denied;
  const { slug } = await ctx.params;
  const post = validSlug(slug) && readArticle(slug);
  return post ? canEditArticle(auth.actor, post) ? NextResponse.json(post, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ error: "Forbidden" }, { status: 403 }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
export async function POST(req: Request, ctx: Ctx) {
  const auth = await authorizeArticles(req, "write"); if (auth.denied) return auth.denied;
  const { slug } = await ctx.params;
  const previous = validSlug(slug) && readArticle(slug);
  if (!previous) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditArticle(auth.actor, previous)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const data = await req.json();
    const next = articleInput(data, previous);
    if (!canManageArticles(auth.actor) && next.meta.published !== previous.meta.published) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    saveArticle(next);
    return NextResponse.json(next);
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
export async function PUT(req: Request, ctx: Ctx) {
  const auth = await authorizeArticles(req, "write"); if (auth.denied) return auth.denied;
  const { slug } = await ctx.params;
  const previous = validSlug(slug) && readArticle(slug);
  if (!previous) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditArticle(auth.actor, previous)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const fd = await req.formData(); const file = fd.get("cover");
    if (!(file instanceof File)) throw new Error("Cover required");
    const post = await saveCover(slug, file);
    return NextResponse.json(post);
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
}
