import { NextResponse } from "next/server";
import {
  albumCoverUrl,
  getNowPlaying,
  spotifyFailureBody,
} from "@/lib/spotify";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await getNowPlaying();
    if (res.status === 204) return NextResponse.json({ isPlaying: false });
    if (!res.ok) throw new Error("Spotify unavailable");
    const data = await res.json();
    const track = data.item;
    if (!track?.name || data.currently_playing_type !== "track")
      return NextResponse.json({ isPlaying: false });
    return NextResponse.json({
      isPlaying: data.is_playing === true,
      title: track.name,
      artist: (track.artists ?? [])
        .map((a: { name: string }) => a.name)
        .join(", "),
      album: track.album?.name ?? "",
      albumImage: albumCoverUrl(track.album?.images),
      url: track.external_urls?.spotify,
      progress: data.progress_ms ?? 0,
      duration: track.duration_ms,
    });
  } catch (error) {
    const failure = spotifyFailureBody(error);
    return NextResponse.json(
      { isPlaying: false, ...failure.body },
      { status: failure.httpStatus },
    );
  }
}
