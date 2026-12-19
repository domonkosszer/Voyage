import { NextResponse } from "next/server";
import { listArticles } from "@/lib/posts-store";
export const dynamic = "force-dynamic";
export function GET() { return NextResponse.json(listArticles(undefined, true).map(({ slug, meta }) => ({ slug, ...meta }))); }
