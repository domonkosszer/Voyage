import { NextResponse } from "next/server";
import { authorizeArticles } from "@/lib/admin-auth";
import { deleteArticle, readArticle, validSlug } from "@/lib/posts-store";
export const runtime = "nodejs";
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await authorizeArticles(req, "manage"); if (auth.denied) return auth.denied;
  const { slug } = await params;
  if (!validSlug(slug) || !readArticle(slug)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  deleteArticle(slug); return NextResponse.json({ ok: true });
}
