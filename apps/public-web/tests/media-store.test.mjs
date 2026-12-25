import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { listMedia, uploadMedia, updateMedia, deleteMedia, getMediaBytes } from "../lib/media-store.ts";

test("managed upload inventory, tags, reference guard and deletion; legacy files read-only", async () => {
  const previous = process.cwd(); const prevDir = process.env.MEDIA_LIBRARY_DIR;
  const base = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "voyage-media-test-"));
  try {
    process.chdir(base); process.env.MEDIA_LIBRARY_DIR = path.join(base, "storage");
    fs.mkdirSync(path.join(base, "public", "uploads"), { recursive: true });
    fs.mkdirSync(path.join(base, "public", "content"), { recursive: true });
    fs.writeFileSync(path.join(base, "public", "uploads", "old.jpg"), "legacy");
    fs.symlinkSync(base, path.join(base, "public", "uploads", "unsafe"));
    const input = await sharp({ create: { width: 3, height: 3, channels: 3, background: "red" } }).png().toBuffer();
    await assert.rejects(uploadMedia(new File(["not an image"], "bad.png", { type: "image/png" }), [], ""));
    await assert.rejects(uploadMedia(new File([input], "bad.png", { type: "text/plain" }), [], ""));
    await assert.rejects(uploadMedia(new File([input], "bad.png", { type: "image/png" }), [], "../escape"));
    const item = await uploadMedia(new File([input], "one.png", { type: "image/png" }), ["home"], "campaigns");
    assert.match(item.url, /^\/api\/media\/[a-f0-9-]{36}$/);
    assert.equal((await sharp(getMediaBytes(item.id)).metadata()).format, "webp");
    assert.equal(listMedia().filter(i => !i.managed).length, 1);
    assert.equal(updateMedia(item.id, ["new", "new"], "news").tags.length, 1);
    fs.writeFileSync(path.join(base, "public", "content", "references.json"), JSON.stringify({ image: item.url }));
    assert.equal(listMedia().find(i => i.id === item.id)?.referenced, true);
    assert.throws(() => deleteMedia(item.id), /referenced/);
    fs.unlinkSync(path.join(base, "public", "content", "references.json"));
    assert.throws(() => deleteMedia("../old.jpg"), /Invalid media id/);
    deleteMedia(item.id);
    assert.equal(listMedia().filter(i => i.managed).length, 0);
    assert.equal(fs.readFileSync(path.join(base, "public", "uploads", "old.jpg"), "utf8"), "legacy");
  } finally { process.chdir(previous); if (prevDir === undefined) delete process.env.MEDIA_LIBRARY_DIR; else process.env.MEDIA_LIBRARY_DIR = prevDir; fs.rmSync(base, { recursive: true, force: true }); }
});

test("storage symlink rejected", async () => {
  const previous = process.env.MEDIA_LIBRARY_DIR;
  const base = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "voyage-media-link-"));
  try {
    fs.mkdirSync(path.join(base, "real")); fs.symlinkSync(path.join(base, "real"), path.join(base, "linked")); process.env.MEDIA_LIBRARY_DIR = path.join(base, "linked");
    const input = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
    await assert.rejects(uploadMedia(new File([input], "ok.png", { type: "image/png" }), [], ""), /Unsafe media directory/);
  } finally { if (previous === undefined) delete process.env.MEDIA_LIBRARY_DIR; else process.env.MEDIA_LIBRARY_DIR = previous; fs.rmSync(base, { recursive: true, force: true }); }
});
