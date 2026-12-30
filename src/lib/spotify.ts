const TOKEN_URL = "https://accounts.spotify.com/api/token";

export type SpotifyLinkStatus = "unconfigured" | "logged-out";
let cachedToken: { token: string; expiresAt: number } | undefined;
let refreshOverride: string | undefined;
let tokenRequest: Promise<string> | undefined;

type LinkError = Error & { spotifyStatus: SpotifyLinkStatus };

function linkError(status: SpotifyLinkStatus): LinkError {
  const error = new Error(
    status === "logged-out"
      ? "Spotify session expired"
      : "Spotify is not configured",
  ) as LinkError;
  error.spotifyStatus = status;
  return error;
}

export function spotifyLinkStatus(error: unknown): SpotifyLinkStatus | null {
  if (!error || typeof error !== "object" || !("spotifyStatus" in error))
    return null;
  const status = (error as { spotifyStatus?: unknown }).spotifyStatus;
  return status === "unconfigured" || status === "logged-out" ? status : null;
}

// Token-endpoint failures. invalid_grant means the stored refresh token is
// expired or revoked. invalid_client means the app id or secret was rejected.
export function classifyTokenFailure(
  errorCode: string | undefined,
): SpotifyLinkStatus | "unavailable" {
  if (errorCode === "invalid_grant") return "logged-out";
  if (errorCode === "invalid_client") return "unconfigured";
  return "unavailable";
}

export function spotifyFailureBody(
  error: unknown,
):
  | { httpStatus: 200; body: { status: SpotifyLinkStatus } }
  | { httpStatus: 503; body: { error: "Spotify unavailable" } } {
  const status = spotifyLinkStatus(error);
  if (status) return { httpStatus: 200, body: { status } };
  return { httpStatus: 503, body: { error: "Spotify unavailable" } };
}

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function credentials() {
  const clientId = readEnv("SPOTIFY_CLIENT_ID");
  const clientSecret = readEnv("SPOTIFY_CLIENT_SECRET");
  const refreshToken = refreshOverride ?? readEnv("SPOTIFY_REFRESH_TOKEN");
  if (!clientId || !clientSecret || !refreshToken) return null;
  return { clientId, clientSecret, refreshToken };
}

export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now())
    return cachedToken.token;
  if (tokenRequest) return tokenRequest;
  tokenRequest = (async () => {
    const creds = credentials();
    if (!creds) throw linkError("unconfigured");
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${creds.clientId}:${creds.clientSecret}`,
        ).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: creds.refreshToken,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json().catch(() => null)) as {
      access_token?: unknown;
      expires_in?: unknown;
      refresh_token?: unknown;
      error?: unknown;
    } | null;
    if (!res.ok || typeof data?.access_token !== "string") {
      const kind = classifyTokenFailure(
        typeof data?.error === "string" ? data.error : undefined,
      );
      if (kind === "unavailable")
        throw new Error("Spotify authorization unavailable");
      throw linkError(kind);
    }
    if (typeof data.refresh_token === "string" && data.refresh_token)
      refreshOverride = data.refresh_token;
    const expiresIn = Number(data.expires_in);
    const seconds = Number.isFinite(expiresIn)
      ? Math.max(0, expiresIn - 60)
      : 0;
    cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + seconds * 1000,
    };
    return data.access_token;
  })();
  try {
    return await tokenRequest;
  } finally {
    tokenRequest = undefined;
  }
}

async function authorizedFetch(path: string, revalidate?: number) {
  const run = async (fresh: boolean) => {
    const token = await getAccessToken();
    return fetch(`https://api.spotify.com/v1${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      ...(fresh || !revalidate
        ? { cache: "no-store" as const }
        : { next: { revalidate } }),
      signal: AbortSignal.timeout(8000),
    });
  };
  let response = await run(false);
  if (response.status !== 401) return response;
  cachedToken = undefined;
  response = await run(true);
  if (response.status === 401) throw linkError("logged-out");
  return response;
}

export async function getNowPlaying() {
  return authorizedFetch("/me/player/currently-playing");
}

export async function getRecentlyPlayed() {
  return authorizedFetch("/me/player/recently-played?limit=5");
}

export async function getTopArtists() {
  return authorizedFetch("/me/top/artists?limit=8&time_range=short_term", 900);
}

export async function getPlaylists() {
  return authorizedFetch("/me/playlists?limit=5", 300);
}

export function albumCoverUrl(
  images: { url?: string; width?: number }[] | null | undefined,
): string | null {
  const usable = (images ?? []).flatMap((image) =>
    image.url ? [{ url: image.url, width: image.width }] : [],
  );
  if (!usable.length) return null;
  const fitted = usable.filter((image) => (image.width ?? 0) >= 64);
  const pool = fitted.length > 0 ? fitted : usable;
  return pool.reduce((smallest, image) =>
    (image.width ?? Number.POSITIVE_INFINITY) <
    (smallest.width ?? Number.POSITIVE_INFINITY)
      ? image
      : smallest,
  ).url;
}

export interface PlaylistTrack {
  name: string;
  artists: { name: string }[];
}

// February 2026: playlist rows expose the track on `item`. `track` remains,
// but as a boolean, so reading it as an object drops every row.
export function playlistEntry(row: unknown): PlaylistTrack | null {
  if (!row || typeof row !== "object") return null;
  const record = row as { item?: unknown; track?: unknown };
  const candidate = [record.item, record.track].find(
    (value): value is { name?: unknown; artists?: unknown } =>
      !!value && typeof value === "object",
  );
  if (!candidate || typeof candidate.name !== "string" || !candidate.name)
    return null;
  const artists = Array.isArray(candidate.artists)
    ? candidate.artists.flatMap((artist) => {
        if (!artist || typeof artist !== "object") return [];
        const name = (artist as { name?: unknown }).name;
        return typeof name === "string" ? [{ name }] : [];
      })
    : [];
  return { name: candidate.name, artists };
}

export async function getPlaylistTracks(id: string) {
  return authorizedFetch(
    `/playlists/${encodeURIComponent(id)}/items?limit=5`,
    300,
  );
}
