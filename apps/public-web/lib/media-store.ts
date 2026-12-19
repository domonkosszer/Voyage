import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

export type MediaItem = { id: string; url: string; name: string; tags: string[]; folder: string; managed: boolean; size: number; createdAt: string; referenced?: boolean };
const idPattern = /^[a-f0-9-]{36}$/;
const publicRoot = () => path.join(process.cwd(), "public");
const root = () => path.resolve(process.env.MEDIA_LIBRARY_DIR || path.join(publicRoot(), "media", "library"));

// Check every ancestor, not just the leaf: an attacker must not redirect storage via a symlink.
function ensureDirectory(dir: string, create = false) {
  const absolute = path.resolve(dir);
  let current = path.parse(absolute).root;
  for (const part of absolute.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    try { if (!fs.lstatSync(current).isDirectory()) throw new Error("Unsafe media directory"); }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT" || !create) throw e; fs.mkdirSync(current); }
  }
}
function safeFile(file: string) { const stat = fs.lstatSync(file); if (!stat.isFile() || stat.nlink !== 1) throw new Error("Unsafe media file"); return stat; }
function mediaPath(id: string, ext: "json" | "webp") { if (!idPattern.test(id)) throw new Error("Invalid media id"); return path.join(root(), `${id}.${ext}`); }
function readManaged(id: string): MediaItem {
  ensureDirectory(root());
  const file = mediaPath(id, "json"); safeFile(file);
  const value = JSON.parse(fs.readFileSync(file, "utf8")) as MediaItem;
  if (value.id !== id || value.managed !== true || value.url !== `/api/media/${id}`) throw new Error("Invalid media record");
  safeFile(mediaPath(id, "webp"));
  return value;
}
function validateOrganization(tags: unknown, folder: unknown) {
  if (!Array.isArray(tags) || tags.length > 12 || tags.some(t => typeof t !== "string" || !/^[a-z0-9][a-z0-9 -]{0,39}$/.test(t))) throw new Error("Invalid tags (up to 12, lowercase letters, numbers and spaces)");
  if (typeof folder !== "string" || folder.length > 60 || (folder !== "" && !/^[a-z0-9][a-z0-9 -]*$/.test(folder))) throw new Error("Invalid folder");
  return { tags: [...new Set(tags)] as string[], folder };
}
function saveRecord(item: MediaItem, creating = false) {
  const file = mediaPath(item.id, "json");
  if (!creating) safeFile(file);
  const temp = path.join(root(), `${randomUUID()}.tmp`);
  try { fs.writeFileSync(temp, JSON.stringify(item), { flag: "wx", mode: 0o600 }); if (creating) fs.linkSync(temp, file); else fs.renameSync(temp, file); }
  finally { try { fs.unlinkSync(temp); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; } }
}
export async function uploadMedia(file: File, tags: unknown, folder: unknown): Promise<MediaItem> {
  const org = validateOrganization(tags, folder);
  if (!file || !["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) throw new Error("JPEG, PNG or WebP image required (max 5 MB)");
  const input = Buffer.from(await file.arrayBuffer());
  const image = sharp(input, { limitInputPixels: 40_000_000, animated: false, failOn: "error" });
  const metadata = await image.metadata();
  const formats: Record<string, string> = { "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp" };
  if (metadata.format !== formats[file.type] || !metadata.width || !metadata.height || metadata.width * metadata.height > 40_000_000 || (metadata.pages || 1) !== 1) throw new Error("Invalid or unsupported image data");
  const encoded = await image.rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  ensureDirectory(root(), true);
  const id = randomUUID();
  const item: MediaItem = { id, url: `/api/media/${id}`, name: path.basename(file.name).slice(0, 120), ...org, managed: true, size: encoded.length, createdAt: new Date().toISOString() };
  const imageFile = mediaPath(id, "webp");
  fs.writeFileSync(imageFile, encoded, { flag: "wx", mode: 0o600 });
  try { saveRecord(item, true); } catch (e) { fs.unlinkSync(imageFile); throw e; }
  return item;
}
export function getMediaBytes(id: string) { readManaged(id); return fs.readFileSync(mediaPath(id, "webp")); }
function walk(dir: string, depth: number, visit: (file: string) => void) {
  if (depth > 9) return;
  let entries: fs.Dirent[];
  try { ensureDirectory(dir); entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return; throw e; }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, depth + 1, visit);
    else if (entry.isFile()) visit(file);
  }
}
// Conservatively inspect all authored content, not just collections. Unknown external references cannot be detected.
export function isReferenced(item: MediaItem): boolean {
  const needles = [item.url, `/media/library/${item.id}.webp`];
  let found = false;
  for (const dir of [path.join(process.cwd(), "content"), path.join(publicRoot(), "content"), path.join(process.cwd(), "app"), path.join(process.cwd(), "components"), path.join(process.cwd(), "lib"), ...(process.env.POSTS_DIR ? [path.resolve(process.env.POSTS_DIR)] : [])]) {
    walk(dir, 0, file => {
      if (found || !/\.(json|md|mdx|tsx?|html|css)$/.test(file)) return;
      if (fs.statSync(file).size > 2_000_000) return;
      const text = fs.readFileSync(file, "utf8");
      if (needles.some(needle => text.includes(needle))) found = true;
    });
    if (found) break;
  }
  return found;
}
export function updateMedia(id: string, tags: unknown, folder: unknown) { const item = readManaged(id); const updated = { ...item, ...validateOrganization(tags, folder) }; saveRecord(updated); return updated; }
export function deleteMedia(id: string) {
  const item = readManaged(id);
  if (isReferenced(item)) throw new Error("Media is referenced by site content; remove references first");
  // Only UUID-owned assets with a matching record can be removed; legacy assets are never deletable.
  safeFile(mediaPath(id, "webp"));
  fs.unlinkSync(mediaPath(id, "webp"));
  fs.unlinkSync(mediaPath(id, "json"));
}
export function listMedia(): MediaItem[] {
  const result: MediaItem[] = [];
  try { ensureDirectory(root()); for (const entry of fs.readdirSync(root(), { withFileTypes: true })) {
    if (entry.isFile() && idPattern.test(entry.name.slice(0, -5)) && entry.name.endsWith(".json")) {
      try { const item = readManaged(entry.name.slice(0, -5)); result.push({ ...item, referenced: isReferenced(item) }); } catch { /* ignore malformed or unsafe entries */ }
    }
  } } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
  const dirs = ["media", "uploads", "images", "blog", "content/posts"];
  for (const dir of dirs) walk(path.join(publicRoot(), dir), 0, file => {
    const relative = path.relative(publicRoot(), file).split(path.sep).join("/");
    if (relative.startsWith("media/library/")) return;
    if (!/\.(png|jpe?g|webp|gif|avif)$/i.test(file)) return;
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) return;
    result.push({ id: relative, url: `/${relative.split("/").map(encodeURIComponent).join("/")}`, name: path.basename(file), tags: [], folder: path.dirname(relative), managed: false, size: stat.size, createdAt: stat.mtime.toISOString() });
  });
  return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
