import { createHmac, randomBytes } from "node:crypto";

export const TWITTER_CREDENTIAL_KEYS = [
  "TWITTER_API_KEY",
  "TWITTER_API_SECRET",
  "TWITTER_ACCESS_TOKEN",
  "TWITTER_ACCESS_TOKEN_SECRET",
] as const;

export const TWEET_ENDPOINT = "https://api.twitter.com/2/tweets";

export type TwitterCredentials = {
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
};

export type PublishResult =
  | { ok: true; twitterCalled: true }
  | { ok: false; twitterCalled: boolean; error: string; status: number };

type Env = Record<string, string | undefined>;

export function missingTwitterCredentials(env: Env) {
  return TWITTER_CREDENTIAL_KEYS.filter((key) => !env[key]?.trim());
}

export function twitterCredentials(
  env: Env,
):
  | { ok: true; credentials: TwitterCredentials }
  | { ok: false; missing: string[] } {
  const missing = missingTwitterCredentials(env);
  if (missing.length) return { ok: false, missing: [...missing] };
  return {
    ok: true,
    credentials: {
      apiKey: env.TWITTER_API_KEY!.trim(),
      apiSecret: env.TWITTER_API_SECRET!.trim(),
      accessToken: env.TWITTER_ACCESS_TOKEN!.trim(),
      accessTokenSecret: env.TWITTER_ACCESS_TOKEN_SECRET!.trim(),
    },
  };
}

export function percentEncode(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function oauth1Signature(options: {
  method: string;
  url: string;
  credentials: TwitterCredentials;
  nonce: string;
  timestamp: string;
  extraParams?: Record<string, string>;
}) {
  const oauth: Record<string, string> = {
    oauth_consumer_key: options.credentials.apiKey,
    oauth_nonce: options.nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: options.timestamp,
    oauth_token: options.credentials.accessToken,
    oauth_version: "1.0",
  };
  const params = { ...options.extraParams, ...oauth };
  const parameterString = Object.keys(params)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join("&");
  const base = [
    options.method.toUpperCase(),
    percentEncode(options.url),
    percentEncode(parameterString),
  ].join("&");
  const signingKey = `${percentEncode(options.credentials.apiSecret)}&${percentEncode(options.credentials.accessTokenSecret)}`;
  return createHmac("sha1", signingKey).update(base).digest("base64");
}

export function oauth1AuthorizationHeader(
  options: Parameters<typeof oauth1Signature>[0],
) {
  const signature = oauth1Signature(options);
  const pairs: Record<string, string> = {
    oauth_consumer_key: options.credentials.apiKey,
    oauth_nonce: options.nonce,
    oauth_signature: signature,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: options.timestamp,
    oauth_token: options.credentials.accessToken,
    oauth_version: "1.0",
  };
  const header = Object.keys(pairs)
    .sort()
    .map((key) => `${key}="${percentEncode(pairs[key])}"`)
    .join(", ");
  return `OAuth ${header}`;
}

function credentialsError(missing: string[]): PublishResult {
  return {
    ok: false,
    twitterCalled: false,
    status: 503,
    error: `Twitter credentials are missing (${missing.join(", ")}). The post was not sent, and Twitter was not contacted.`,
  };
}

export async function publishTweet(
  text: string,
  env: Env,
  fetchImpl: typeof fetch,
): Promise<PublishResult> {
  const creds = twitterCredentials(env);
  if (!creds.ok) return credentialsError(creds.missing);
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 280) {
    return {
      ok: false,
      twitterCalled: false,
      status: 400,
      error: "This post does not fit in a tweet, so it was not sent.",
    };
  }
  let response: Response;
  try {
    response = await fetchImpl(TWEET_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: oauth1AuthorizationHeader({
          method: "POST",
          url: TWEET_ENDPOINT,
          credentials: creds.credentials,
          nonce: randomBytes(16).toString("hex"),
          timestamp: String(Math.floor(Date.now() / 1000)),
        }),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: trimmed }),
    });
  } catch {
    return {
      ok: false,
      twitterCalled: true,
      status: 502,
      error: "Twitter could not be reached. The post was not confirmed.",
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      twitterCalled: true,
      status: 502,
      error: "Twitter rejected the post.",
    };
  }
  return { ok: true, twitterCalled: true };
}
