import { test } from "node:test";
import assert from "node:assert/strict";
import {
  markdownToTiptapDoc,
  parseArticleBlocks,
  tiptapDocToMarkdown,
  validateArticleDirectives,
} from "../lib/article-format.ts";

test("preserves exact 1, 2, 3+ empty paragraph breaks in round-trip", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "First" }] },
      { type: "paragraph", content: [{ type: "text", text: "One break" }] },
      { type: "paragraph" },
      { type: "paragraph", content: [{ type: "text", text: "Two breaks" }] },
      { type: "paragraph" },
      { type: "paragraph" },
      { type: "paragraph", content: [{ type: "text", text: "Three breaks" }] },
    ],
  };

  const md = tiptapDocToMarkdown(doc);
  assert.equal(md, "First\n\nOne break\n\n::space\n\nTwo breaks\n\n::space\n\n::space\n\nThree breaks");

  const blocks = parseArticleBlocks(md);
  assert.deepEqual(
    blocks.map((b) => (b.type === "paragraph" ? b.text : b.type)),
    ["First", "One break", "spacer", "Two breaks", "spacer", "spacer", "Three breaks"]
  );

  const reloaded = markdownToTiptapDoc(md);
  assert.equal(tiptapDocToMarkdown(reloaded), md);
});

test("preserves raw Markdown extra blank newlines as spacers", () => {
  const md = "Alpha\n\n\nBeta\n\n\n\nGamma";
  const blocks = parseArticleBlocks(md);
  assert.deepEqual(
    blocks.map((b) => (b.type === "paragraph" ? b.text : b.type)),
    ["Alpha", "spacer", "Beta", "spacer", "spacer", "Gamma"]
  );
});

test("round-trips alignment, tones, underline, pull-quote, statement box, dividers, image and gallery", () => {
  const source = [
    ":::lead center\nBig intro with **bold**, *italic*, ++underline++, ~~strike~~ and [Voyage](/about).\n:::",
    ":::center\n## Centered Heading\n:::",
    ":::right\nRight-aligned paragraph.\n:::",
    ":::note center\nSmall caption note.\n:::",
    ":::quote center\nProgress is earned in repetition.\n:::",
    ":::statement center\nVOYAGE begins when you take your attention back.\n:::",
    "::divider",
    "::divider[marks]",
    "::image[/blog/first.jpg | size=wide | caption=Morning run]",
    "::gallery[/blog/first.jpg | /blog/second.jpg | caption=Session pair]",
  ].join("\n\n");

  const doc = markdownToTiptapDoc(source);
  const serialized = tiptapDocToMarkdown(doc);
  assert.equal(serialized, source);
});

test("rejects unsafe URLs in ::image and ::gallery directives", () => {
  assert.ok(validateArticleDirectives("::image[javascript:alert(1) | size=normal]"));
  assert.ok(validateArticleDirectives("::gallery[/blog/ok.jpg | data:text/html,evil]"));
  assert.equal(validateArticleDirectives("::image[/api/media/1234 | size=wide | caption=Clean]"), null);
});
