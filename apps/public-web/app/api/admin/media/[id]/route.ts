import { NextResponse } from "next/server";
import { authorizeArticles } from "@/lib/admin-auth";
import { deleteMedia, updateMedia } from "@/lib/media-store";
export const runtime = "nodejs";
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeArticles(req, "manage"); if (auth.denied) return auth.denied;
  try { const { id } = await context.params; const body = await req.json(); return NextResponse.json({ item: updateMedia(id, body.tags, body.folder) }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Update failed" }, { status: 400 }); }
}
export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeArticles(req, "manage"); if (auth.denied) return auth.denied;
  try { const { id } = await context.params; deleteMedia(id); return NextResponse.json({ deleted: true }); }
  catch (e) { const message = e instanceof Error ? e.message : "Delete failed"; return NextResponse.json({ error: message }, { status: message.includes("referenced") ? 409 : 400 }); }
}
