import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { articleInput, deleteArticle, listArticles, readArticle, saveArticle, saveCover, validSlug } from "../lib/posts-store.ts";

function fixture(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "voyage-posts-"));
  try { return fn(root); } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
test("legacy dated MDX is published by default; edits preserve filename and body", () => fixture(root => {
  fs.mkdirSync(path.join(root,"legacy"));
  const file = path.join(root,"legacy","2026-04-14.mdx");
  fs.writeFileSync(file, '---\ntitle: "Legacy"\ndate: "2026-04-14"\nimage: "./cover.jpg"\n---\n\nOriginal text');
  assert.equal(listArticles(root, true).length, 1);
  const original = readArticle("legacy", root);
  assert.equal(original.meta.author, undefined);
  assert.equal(original.meta.submitted, false);
  assert.equal(original.content.trim(), "Original text");
  const updated = articleInput({ excerpt: "Changed", published: false }, original);
  saveArticle(updated, root);
  assert.ok(fs.existsSync(file));
  assert.equal(readArticle("legacy", root).meta.image, "./cover.jpg");
  assert.equal(listArticles(root, true).length, 0);
  assert.equal(readArticle("legacy", root).content.trim(), "Original text");
  saveArticle(articleInput({ published: true }, readArticle("legacy",root)), root);
  assert.equal(listArticles(root, true).length, 1);
  deleteArticle("legacy",root);
  assert.equal(readArticle("legacy",root), null);
}));
test("draft create, publish, metadata and slug protection", () => fixture(root => {
  const article = articleInput({ slug: "new-story", title: "New story", date: "2026-05-01", category: "Travel", seoTitle: "Trip", content: "**Hello**", published: false });
  article.meta.author = "alice";
  saveArticle(article, root, true);
  assert.equal(listArticles(root,true).length, 0);
  assert.equal(readArticle("new-story",root).meta.seoTitle,"Trip");
  assert.equal(readArticle("new-story",root).meta.author,"alice");
  saveArticle(articleInput({ submitted: true, author: "mallory" },readArticle("new-story",root)),root);
  assert.equal(readArticle("new-story",root).meta.submitted,true);
  assert.equal(readArticle("new-story",root).meta.author,"alice");
  assert.throws(() => saveArticle(article,root,true));
  assert.throws(() => articleInput({ slug: "../escape", title: "Bad" }));
  assert.throws(() => articleInput({ slug: "test", title: "Bad", date: "2026-02-30" }));
  assert.equal(validSlug("%2e%2e"),false);
  assert.throws(() => readArticle("../escape",root));
}));
test("symlink post directories are ignored", () => fixture(root => {
  const outside = fs.mkdtempSync(path.join(os.tmpdir(),"voyage-outside-"));
  try { fs.symlinkSync(outside,path.join(root,"linked")); assert.equal(listArticles(root).length,0); assert.throws(() => readArticle("linked",root)); } finally { fs.rmSync(outside,{recursive:true,force:true}); }
}));
test("legacy public article migrates to private storage on edit without losing cover", () => {
  const cwd = process.cwd();
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "voyage-migrate-"));
  try {
    process.chdir(sandbox);
    const legacy = path.join(sandbox,"public","content","posts","old-story");
    fs.mkdirSync(legacy,{recursive:true});
    fs.writeFileSync(path.join(legacy,"2026-04-14.mdx"),'---\ntitle: Legacy\ndate: 2026-04-14\nimage: ./cover.png\n---\n\nOld body');
    fs.writeFileSync(path.join(legacy,"cover.png"),"cover bytes");
    const article = readArticle("old-story");
    assert.equal(article.meta.published,true);
    saveArticle(articleInput({ published:false },article));
    assert.equal(readArticle("old-story").meta.published,false);
    assert.equal(listArticles(undefined,true).length,0);
    assert.equal(fs.existsSync(legacy),false);
    assert.equal(fs.readFileSync(path.join(sandbox,"content","posts","old-story","cover.png"),"utf8"),"cover bytes");
  } finally { process.chdir(cwd); fs.rmSync(sandbox,{recursive:true,force:true}); }
});
test("uploaded cover is decoded and stored as webp; invalid image rejected", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "voyage-cover-"));
  try {
    saveArticle(articleInput({slug:"cover-test",title:"Cover",published:false}),root,true);
    const png = await sharp({create:{width:4,height:4,channels:3,background:"blue"}}).png().toBuffer();
    const article = await saveCover("cover-test",new File([png],"upload.png",{type:"image/png"}),root);
    assert.equal(article.meta.image,"./cover.webp");
    assert.equal((await sharp(path.join(root,"cover-test","cover.webp")).metadata()).format,"webp");
    await assert.rejects(saveCover("cover-test",new File(["not an image"],"bad.png",{type:"image/png"}),root));
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
