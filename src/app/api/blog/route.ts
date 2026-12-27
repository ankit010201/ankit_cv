import { NextResponse } from "next/server";
import { getPost, listPosts, tweetTextFor } from "@/lib/blog";
import { publishTweet } from "@/lib/twitter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  const posts = listPosts().map((post) => ({
    slug: post.slug,
    title: post.title,
    date: post.date,
    summary: post.summary,
    sample: post.sample,
    html: post.html,
  }));
  return NextResponse.json(
    { posts },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let slug = "";
  try {
    const body = (await request.json()) as { slug?: unknown };
    slug = typeof body.slug === "string" ? body.slug : "";
  } catch {
    return NextResponse.json(
      { ok: false, twitterCalled: false, error: "Missing post." },
      { status: 400 },
    );
  }
  const post = getPost(slug);
  if (!post) {
    return NextResponse.json(
      {
        ok: false,
        twitterCalled: false,
        error: "That post is not on the log.",
      },
      { status: 404 },
    );
  }
  const result = await publishTweet(tweetTextFor(post), process.env, fetch);
  if (!result.ok && !result.twitterCalled)
    console.info("blog tweet blocked before twitter; twitter not called");
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        twitterCalled: result.twitterCalled,
        error: result.error,
      },
      { status: result.status },
    );
  }
  return NextResponse.json({ ok: true, twitterCalled: true });
}
