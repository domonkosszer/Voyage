import { NextResponse } from "next/server";
import { authorizeArticles } from "@/lib/admin-auth";
import { listMedia, uploadMedia } from "@/lib/media-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const auth = await authorizeArticles(req); if (auth.denied) return auth.denied;
  try { return NextResponse.json({ items: listMedia() }, { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "Cannot read media inventory" }, { status: 500 }); }
}
export async function POST(req: Request) {
  const auth = await authorizeArticles(req, "manage"); if (auth.denied) return auth.denied;
  if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024) return NextResponse.json({ error: "Upload too large" }, { status: 413 });
  try {
    const data = await req.formData(); const file = data.get("file");
    const tags = JSON.parse(String(data.get("tags") || "[]"));
    if (!(file instanceof File)) throw new Error("Image required");
    return NextResponse.json({ item: await uploadMedia(file, tags, String(data.get("folder") || "")) }, { status: 201 });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 }); }
}
