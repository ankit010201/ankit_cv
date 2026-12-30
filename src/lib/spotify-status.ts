export type SpotifyLinkStatus = "unconfigured" | "logged-out";

export function spotifyStatusLabel(status: SpotifyLinkStatus): string {
  return status === "logged-out"
    ? "spotify logged out · session expired"
    : "spotify not configured";
}
