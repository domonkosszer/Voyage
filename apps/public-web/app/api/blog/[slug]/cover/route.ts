import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { authorizeArticles } from "@/lib/admin-auth";
import { postsRoot, readArticle, validSlug } from "@/lib/posts-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!validSlug(slug)) return new NextResponse(null, { status: 404 });
  const post = readArticle(slug);
  if (!post?.meta.image) return new NextResponse(null, { status: 404 });
  if (!post.meta.published) { const auth = await authorizeArticles(req); if (auth.denied) return auth.denied; }
  const filename = post.meta.image.slice(2);
  const privateFile = path.join(postsRoot(), slug, filename);
  const file = fs.existsSync(privateFile) ? privateFile : path.join(process.cwd(), "public", "content", "posts", slug, filename);
  try { if (!fs.lstatSync(file).isFile()) throw new Error("Not a file"); const bytes = fs.readFileSync(file); return new NextResponse(bytes, { headers: { "Content-Type": filename.endsWith("png") ? "image/png" : filename.endsWith("webp") ? "image/webp" : "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }); } catch { return new NextResponse(null, { status: 404 }); }
}
