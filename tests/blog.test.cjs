const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parsePost, postsFromDirectory, renderMarkdown, tweetTextFor } =
  require("./load-typescript.cjs")("src/lib/blog.ts");

test("markdown escapes html and keeps safe links", () => {
  const html = renderMarkdown(
    "# Title\n\nSee [site](https://ankitagrawal.com) and <script>alert(1)</script>.\n\n- **bold** item\n",
  );
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /href="https:\/\/ankitagrawal.com"/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test("posts come from markdown files and ignore bad names", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-"));
  fs.writeFileSync(
    path.join(dir, "real-entry.md"),
    "---\ntitle: Real\ndate: 2026-01-02\nsummary: A real note\n---\n\nHello\n",
  );
  fs.writeFileSync(
    path.join(dir, "sample-log.md"),
    '---\ntitle: "SAMPLE: log"\ndate: 2026-01-01\nsummary: Placeholder\nsample: true\n---\n\nSample body\n',
  );
  fs.writeFileSync(
    path.join(dir, "Notes.md"),
    "---\ntitle: X\ndate: 2026-01-01\nsummary: Y\n---\n\nZ\n",
  );
  fs.writeFileSync(path.join(dir, "skip.txt"), "nope");
  const posts = postsFromDirectory(dir);
  assert.deepEqual(
    posts.map((post) => post.slug),
    ["real-entry", "sample-log"],
  );
  assert.equal(posts[1].sample, true);
  assert.equal(posts[0].sample, false);
  assert.equal(
    parsePost(
      "../outside",
      "---\ntitle: X\ndate: 2026-01-01\nsummary: Y\n---\n",
    ),
    null,
  );
});

test("tweet text stays within 280 characters and keeps the site link", () => {
  const short = tweetTextFor({ title: "Hello", summary: "World" });
  assert.ok(short.length <= 280);
  assert.match(short, /https:\/\/ankitagrawal.com\/#blog$/);
  const long = tweetTextFor({
    title: "Title",
    summary: "word ".repeat(200),
  });
  assert.ok(long.length <= 280);
  assert.match(long, /https:\/\/ankitagrawal.com\/#blog$/);
});
