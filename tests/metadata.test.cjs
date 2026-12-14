const { test } = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load-typescript.cjs");

const { metadata } = load("src/app/metadata.ts");
const robots = load("src/app/robots.ts").default;
const sitemap = load("src/app/sitemap.ts").default;

test("social and canonical metadata resolve against the live site", () => {
  assert.equal(metadata.title, "Ankit Agrawal — PersonalOS");
  assert.match(metadata.description, /PersonalOS/);
  assert.equal(metadata.metadataBase.href, "https://ankitagrawal.com/");
  assert.equal(metadata.alternates.canonical, "/");
  assert.equal(metadata.openGraph.type, "website");
  assert.equal(metadata.openGraph.url, "/");
  assert.equal(metadata.openGraph.siteName, "PersonalOS");
  assert.equal(metadata.openGraph.images[0].width, 862);
  assert.equal(metadata.openGraph.images[0].height, 414);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.equal(metadata.twitter.creator, "@Ankit010201");
  assert.equal(metadata.robots.index, true);
  assert.equal(metadata.robots.follow, true);
});

test("robots lets the site be indexed and points at the sitemap", () => {
  const body = robots();
  assert.equal(body.rules.allow, "/");
  assert.equal(body.rules.disallow, "/api/");
  assert.equal(body.sitemap, "https://ankitagrawal.com/sitemap.xml");
  assert.deepEqual(sitemap(), [{ url: "https://ankitagrawal.com" }]);
});
