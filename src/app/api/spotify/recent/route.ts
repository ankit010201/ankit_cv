import { NextResponse } from "next/server";
import { getRecentlyPlayed, spotifyFailureBody } from "@/lib/spotify";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await getRecentlyPlayed();
    if (!res.ok) throw new Error("Spotify unavailable");

    const data = await res.json();
    // Play history entries are null when Spotify can no longer resolve the track.
    const tracks = (data.items ?? []).flatMap(
      (item: {
        track: {
          name?: string;
          artists?: { name: string }[];
          album?: { name: string };
          external_urls?: { spotify: string };
        } | null;
        played_at: string;
      }) => {
        const track = item?.track;
        if (!track?.name) return [];
        return [
          {
            title: track.name,
            artist: (track.artists ?? []).map((a) => a.name).join(", "),
            album: track.album?.name ?? "",
            playedAt: item.played_at,
            url: track.external_urls?.spotify,
          },
        ];
      },
    );

    return NextResponse.json({ tracks });
  } catch (error) {
    const failure = spotifyFailureBody(error);
    return NextResponse.json(
      { tracks: [], ...failure.body },
      { status: failure.httpStatus },
    );
  }
}
