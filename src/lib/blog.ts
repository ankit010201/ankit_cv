import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SITE = "https://ankitagrawal.com/#blog";

export type Post = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  sample: boolean;
  html: string;
};

export function blogDirectory() {
  return join(process.cwd(), "content", "blog");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInlines(text: string) {
  const pattern =
    /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let html = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const index = match.index;
    html += escapeHtml(text.slice(last, index));
    const token = match[0];
    if (token.startsWith("`"))
      html += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
    else if (token.startsWith("**"))
      html += `<strong>${escapeHtml(token.slice(2, -2))}</strong>`;
    else if (token.startsWith("*"))
      html += `<em>${escapeHtml(token.slice(1, -1))}</em>`;
    else {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      if (link)
        html += `<a href="${escapeHtml(link[2])}" rel="noreferrer noopener" target="_blank">${escapeHtml(link[1])}</a>`;
    }
    last = index + token.length;
  }
  html += escapeHtml(text.slice(last));
  return html;
}

export function renderMarkdown(source: string) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  const paragraph: string[] = [];
  const flush = () => {
    if (!paragraph.length) return;
    html.push(`<p>${renderInlines(paragraph.join(" "))}</p>`);
    paragraph.length = 0;
  };
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      flush();
      const level = heading[1].length;
      html.push(`<h${level}>${renderInlines(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }
    if (line.startsWith("- ")) {
      flush();
      const items: string[] = [];
      while (index < lines.length && lines[index].startsWith("- ")) {
        items.push(`<li>${renderInlines(lines[index].slice(2))}</li>`);
        index += 1;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (!line.trim()) {
      flush();
      index += 1;
      continue;
    }
    paragraph.push(line.trim());
    index += 1;
  }
  flush();
  return html.join("");
}

function unquote(value: string) {
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  )
    return value.slice(1, -1);
  return value;
}

export function parsePost(slug: string, raw: string): Post | null {
  if (!SLUG.test(slug)) return null;
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---\n", 4);
  if (end < 0) return null;
  const data: Record<string, string> = {};
  for (const line of text.slice(4, end).split("\n")) {
    if (!line.trim()) continue;
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!match) return null;
    data[match[1]] = unquote(match[2].trim());
  }
  const { title, date, summary } = data;
  if (!title?.trim() || !summary?.trim() || !date || !DATE.test(date))
    return null;
  return {
    slug,
    title: title.trim(),
    date,
    summary: summary.trim(),
    sample: data.sample === "true",
    html: renderMarkdown(text.slice(end + 5).trim()),
  };
}

export function postsFromDirectory(dir: string): Post[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const posts: Post[] = [];
  for (const name of names) {
    if (!name.endsWith(".md")) continue;
    const slug = name.slice(0, -3);
    if (!SLUG.test(slug)) continue;
    let raw: string;
    try {
      raw = readFileSync(join(dir, name), "utf8");
    } catch {
      continue;
    }
    const post = parsePost(slug, raw);
    if (post) posts.push(post);
  }
  posts.sort((a, b) =>
    a.date === b.date
      ? a.title.localeCompare(b.title)
      : a.date < b.date
        ? 1
        : -1,
  );
  return posts;
}

export function listPosts() {
  return postsFromDirectory(blogDirectory());
}

export function getPost(slug: string) {
  if (!SLUG.test(slug)) return null;
  return listPosts().find((post) => post.slug === slug) ?? null;
}

export function tweetTextFor(post: Pick<Post, "title" | "summary">) {
  const title = post.title.trim();
  const summary = post.summary.trim();
  const full = `${title}\n\n${summary}\n\n${SITE}`;
  if (full.length <= 280) return full;
  const summaryBudget = 280 - title.length - SITE.length - 4;
  if (summaryBudget < 1) return `${title}\n\n${SITE}`.slice(0, 280);
  const clipped =
    summary.length > summaryBudget
      ? `${summary.slice(0, summaryBudget - 1).trimEnd()}…`
      : summary;
  return `${title}\n\n${clipped}\n\n${SITE}`;
}
