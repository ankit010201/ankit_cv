import { NextResponse } from "next/server";
import { getTopArtists, spotifyFailureBody } from "@/lib/spotify";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await getTopArtists();
    if (!res.ok) throw new Error("Spotify unavailable");

    const data = await res.json();
    const artists = (data.items ?? []).map((a: { name: string }) => a.name);

    return NextResponse.json({ artists });
  } catch (error) {
    const failure = spotifyFailureBody(error);
    return NextResponse.json(
      { artists: [], ...failure.body },
      { status: failure.httpStatus },
    );
  }
}
