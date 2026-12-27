"use client";

import { useEffect, useState } from "react";

type Post = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  sample: boolean;
  html: string;
};

type TweetState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; message: string }
  | { kind: "error"; message: string };

export default function BlogWindow() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [tweet, setTweet] = useState<TweetState>({ kind: "idle" });

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/blog", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("unavailable");
        const body = (await response.json()) as { posts?: Post[] };
        if (!controller.signal.aborted) {
          const next = Array.isArray(body.posts) ? body.posts : [];
          setPosts(next);
          setSelected(next[0]?.slug ?? null);
        }
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    })();
    return () => controller.abort();
  }, []);

  if (loadError) {
    return (
      <div className="retro-font text-xs text-gray-600">
        The log could not be read.
      </div>
    );
  }
  if (!posts) {
    return <div className="retro-font text-xs text-gray-600">loading...</div>;
  }
  if (!posts.length) {
    return (
      <div className="retro-font space-y-2 text-xs text-gray-700">
        <div className="text-amber-800">LOG_EMPTY.txt</div>
        <p>No posts yet. Add a markdown file in content/blog.</p>
      </div>
    );
  }

  const post = posts.find((item) => item.slug === selected) ?? posts[0];

  async function send() {
    setTweet({ kind: "sending" });
    try {
      const response = await fetch("/api/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: post.slug }),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!response.ok || !body?.ok) {
        setTweet({
          kind: "error",
          message:
            typeof body?.error === "string"
              ? body.error
              : "The post was not sent.",
        });
        return;
      }
      setTweet({ kind: "sent", message: "Posted to X." });
    } catch {
      setTweet({ kind: "error", message: "The post was not sent." });
    }
  }

  return (
    <div className="retro-font space-y-3 text-xs">
      <div className="text-gray-600">// ship log · content/blog</div>
      <div className="flex flex-wrap gap-1" aria-label="Posts">
        {posts.map((item) => (
          <button
            key={item.slug}
            type="button"
            aria-pressed={item.slug === post.slug}
            onClick={() => {
              setSelected(item.slug);
              setTweet({ kind: "idle" });
            }}
            className={`pixelated-button px-2 py-1 ${
              item.slug === post.slug ? "bg-amber-300" : "bg-amber-100"
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>
      <article className="pixelated-border bg-amber-100 p-3">
        <div className="mb-2 text-amber-800">
          {post.date} · {post.slug}.md
        </div>
        {post.sample && (
          <p className="mb-2 text-amber-900" role="status">
            SAMPLE POST. Not a real entry. Replace content/blog/{post.slug}.md
            when you write one.
          </p>
        )}
        <h2 className="mb-2 text-sm text-gray-900">{post.title}</h2>
        <div
          className="space-y-2 leading-relaxed text-gray-700 [&_a]:underline [&_code]:bg-amber-50 [&_h1]:mb-1 [&_h1]:text-sm [&_h2]:mb-1 [&_h2]:text-xs [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-4"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
      </article>
      <button
        type="button"
        className="pixelated-button bg-amber-200 px-3 py-2 disabled:opacity-60"
        disabled={tweet.kind === "sending"}
        onClick={() => void send()}
      >
        {tweet.kind === "sending" ? "Sending..." : "Tweet this post"}
      </button>
      {tweet.kind === "error" && (
        <div
          role="alert"
          className="pixelated-border bg-red-100 p-3 text-red-900"
        >
          {tweet.message}
        </div>
      )}
      {tweet.kind === "sent" && (
        <div
          role="status"
          className="pixelated-border bg-amber-100 p-3 text-gray-800"
        >
          {tweet.message}
        </div>
      )}
    </div>
  );
}
