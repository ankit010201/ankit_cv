const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  missingTwitterCredentials,
  oauth1Signature,
  publishTweet,
  TWEET_ENDPOINT,
  TWITTER_CREDENTIAL_KEYS,
} = require("./load-typescript.cjs")("src/lib/twitter.ts");

const FILLED = {
  TWITTER_API_KEY: "key",
  TWITTER_API_SECRET: "secret",
  TWITTER_ACCESS_TOKEN: "token",
  TWITTER_ACCESS_TOKEN_SECRET: "token-secret",
};

test("missing or blank credentials are named and twitter is never called", async () => {
  assert.deepEqual(missingTwitterCredentials({}), [...TWITTER_CREDENTIAL_KEYS]);
  assert.deepEqual(
    missingTwitterCredentials({ ...FILLED, TWITTER_API_KEY: "  " }),
    ["TWITTER_API_KEY"],
  );
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    throw new Error("twitter was called");
  };
  const empty = await publishTweet("Hello from the log", {}, fetchImpl);
  const blank = await publishTweet(
    "Hello from the log",
    { ...FILLED, TWITTER_ACCESS_TOKEN: " " },
    fetchImpl,
  );
  for (const result of [empty, blank]) {
    assert.equal(result.ok, false);
    assert.equal(result.twitterCalled, false);
    assert.equal(result.status, 503);
    assert.match(result.error, /Twitter was not contacted/);
  }
  assert.match(empty.error, /TWITTER_API_KEY/);
  assert.match(empty.error, /TWITTER_ACCESS_TOKEN_SECRET/);
  assert.match(blank.error, /TWITTER_ACCESS_TOKEN/);
  assert.doesNotMatch(blank.error, /TWITTER_API_KEY/);
  assert.equal(calls, 0);
});

test("oauth1 signature matches the published twitter example", () => {
  const signature = oauth1Signature({
    method: "POST",
    url: "https://api.twitter.com/1.1/statuses/update.json",
    nonce: "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg",
    timestamp: "1318622958",
    credentials: {
      apiKey: "xvz1evFS4wEEPTGEFPHBog",
      apiSecret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw",
      accessToken: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb",
      accessTokenSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE",
    },
    extraParams: {
      include_entities: "true",
      status: "Hello Ladies + Gentlemen, a signed OAuth request!",
    },
  });
  assert.equal(signature, "hCtSmYh+iHYCEqBWrE7C7hYmtUk=");
});

test("a configured account posts once to the tweets endpoint", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return { ok: true };
  };
  const result = await publishTweet("Hello from the log", FILLED, fetchImpl);
  assert.equal(result.ok, true);
  assert.equal(result.twitterCalled, true);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, TWEET_ENDPOINT);
  assert.equal(seen[0].init.method, "POST");
  assert.match(seen[0].init.headers.Authorization, /^OAuth /);
  assert.equal(
    seen[0].init.body,
    JSON.stringify({ text: "Hello from the log" }),
  );
});
