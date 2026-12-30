import { NextResponse } from "next/server";
import {
  getPlaylists,
  getPlaylistTracks,
  playlistEntry,
  spotifyFailureBody,
} from "@/lib/spotify";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await getPlaylists();
    if (!res.ok) throw new Error("Spotify unavailable");

    const data = await res.json();

    const playlists = await Promise.all(
      (data.items ?? [])
        .filter((pl: { id: string; name: string } | null) => pl?.id && pl.name)
        .map(async (pl: { id: string; name: string }) => {
          const tracksRes = await getPlaylistTracks(pl.id);
          const tracksData = tracksRes.ok
            ? await tracksRes.json()
            : { items: [] };

          const tracks = (tracksData.items ?? []).flatMap((row: unknown) => {
            const track = playlistEntry(row);
            if (!track) return [];
            return [
              {
                title: track.name,
                artist: track.artists.map((artist) => artist.name).join(", "),
              },
            ];
          });

          return {
            id: pl.id,
            name: pl.name,
            tracks,
            url: `https://open.spotify.com/playlist/${pl.id}`,
          };
        }),
    );

    return NextResponse.json({ playlists });
  } catch (error) {
    const failure = spotifyFailureBody(error);
    return NextResponse.json(
      { playlists: [], ...failure.body },
      { status: failure.httpStatus },
    );
  }
}
