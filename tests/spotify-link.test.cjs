const { test } = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load-typescript.cjs");

const {
  classifyTokenFailure,
  playlistEntry,
  getAccessToken,
  spotifyLinkStatus,
  spotifyFailureBody,
} = load("src/lib/spotify.ts");

test("token errors separate an expired session from a bad app secret", () => {
  assert.equal(classifyTokenFailure("invalid_grant"), "logged-out");
  assert.equal(classifyTokenFailure("invalid_client"), "unconfigured");
  assert.equal(classifyTokenFailure("server_error"), "unavailable");
  assert.equal(classifyTokenFailure(undefined), "unavailable");
});

test("playlist rows read item and ignore the boolean track flag", () => {
  assert.deepEqual(
    playlistEntry({
      track: true,
      item: { name: "Track A", artists: [{ name: "Artist" }, { name: 1 }] },
    }),
    { name: "Track A", artists: [{ name: "Artist" }] },
  );
  assert.deepEqual(playlistEntry({ track: { name: "Old", artists: [] } }), {
    name: "Old",
    artists: [],
  });
  assert.equal(playlistEntry({ track: true }), null);
  assert.equal(playlistEntry(null), null);
});

test("missing Spotify env is unconfigured, not an unavailable feed", async () => {
  const keys = [
    "SPOTIFY_CLIENT_ID",
    "SPOTIFY_CLIENT_SECRET",
    "SPOTIFY_REFRESH_TOKEN",
  ];
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  try {
    await assert.rejects(getAccessToken(), (error) => {
      assert.equal(spotifyLinkStatus(error), "unconfigured");
      return true;
    });
    assert.deepEqual(spotifyFailureBody({ spotifyStatus: "unconfigured" }), {
      httpStatus: 200,
      body: { status: "unconfigured" },
    });
    assert.deepEqual(spotifyFailureBody({ spotifyStatus: "logged-out" }), {
      httpStatus: 200,
      body: { status: "logged-out" },
    });
    assert.deepEqual(spotifyFailureBody(new Error("boom")), {
      httpStatus: 503,
      body: { error: "Spotify unavailable" },
    });
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
