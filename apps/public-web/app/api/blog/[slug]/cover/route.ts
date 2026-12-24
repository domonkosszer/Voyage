import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { authorizeArticles } from "@/lib/admin-auth";
import { postsRoot, readArticle, validSlug } from "@/lib/posts-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CachedVariant = { etag: string; contentType: string; data: Uint8Array };
const variantCache = new Map<string, CachedVariant>();
const MAX_CACHE_ENTRIES = 64;

function putCache(key: string, entry: CachedVariant) {
  if (variantCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = variantCache.keys().next().value;
    if (oldest !== undefined) variantCache.delete(oldest);
  }
  variantCache.set(key, entry);
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!validSlug(slug)) return new NextResponse(null, { status: 404 });
  const post = readArticle(slug);
  if (!post?.meta.image) return new NextResponse(null, { status: 404 });
  if (!post.meta.published) {
    const auth = await authorizeArticles(req);
    if (auth.denied) return auth.denied;
  }

  const filename = post.meta.image.slice(2);
  const privateFile = path.join(postsRoot(), slug, filename);
  const file = fs.existsSync(privateFile)
    ? privateFile
    : path.join(process.cwd(), "public", "content", "posts", slug, filename);

  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) throw new Error("Not a file");

    const url = new URL(req.url);
    const rawWidth = url.searchParams.get("w");
    const parsedWidth = rawWidth ? Number.parseInt(rawWidth, 10) : NaN;

    // Optional resized WebP/JPEG path (used by mobile clients to avoid multi-MB raw PNGs)
    if (Number.isFinite(parsedWidth) && parsedWidth > 0) {
      const targetWidth = Math.max(200, Math.min(1600, parsedWidth));
      const accept = req.headers.get("accept") || "";
      const format = accept.includes("image/webp") ? "webp" : "jpeg";
      const etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}-${targetWidth}-${format}"`;

      if (post.meta.published && req.headers.get("if-none-match") === etag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            ETag: etag,
            Vary: "Accept",
            "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
          },
        });
      }

      const cacheKey = `${file}:${etag}`;
      let cached = variantCache.get(cacheKey);
      if (!cached) {
        const pipeline = sharp(file).rotate().resize({ width: targetWidth, withoutEnlargement: true });
        const buffer =
          format === "webp"
            ? await pipeline.webp({ quality: 80, effort: 4 }).toBuffer()
            : await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
        cached = {
          etag,
          contentType: format === "webp" ? "image/webp" : "image/jpeg",
          data: new Uint8Array(buffer),
        };
        putCache(cacheKey, cached);
      }

      return new NextResponse(Buffer.from(cached.data), {
        headers: {
          "Content-Type": cached.contentType,
          ETag: cached.etag,
          Vary: "Accept",
          "Cache-Control": post.meta.published
            ? "public, max-age=3600, stale-while-revalidate=86400"
            : "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // Default path (Desktop / Admin): exact original file untouched
    const bytes = fs.readFileSync(file);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": filename.endsWith("png")
          ? "image/png"
          : filename.endsWith("webp")
            ? "image/webp"
            : "image/jpeg",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
