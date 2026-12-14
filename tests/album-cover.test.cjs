const { test } = require("node:test");
const assert = require("node:assert/strict");
const { albumCoverUrl } = require("./load-typescript.cjs")(
  "src/lib/spotify.ts",
);

test("album art uses the smallest image that still covers a 40px slot", () => {
  assert.equal(
    albumCoverUrl([
      { url: "https://i.scdn.co/large", width: 640 },
      { url: "https://i.scdn.co/mid", width: 300 },
      { url: "https://i.scdn.co/small", width: 64 },
    ]),
    "https://i.scdn.co/small",
  );
  assert.equal(
    albumCoverUrl([{ url: "https://i.scdn.co/only", width: 640 }]),
    "https://i.scdn.co/only",
  );
  assert.equal(albumCoverUrl([]), null);
  assert.equal(albumCoverUrl(undefined), null);
  assert.equal(
    albumCoverUrl([
      { url: "https://i.scdn.co/a" },
      { url: "https://i.scdn.co/b" },
    ]),
    "https://i.scdn.co/a",
  );
});
