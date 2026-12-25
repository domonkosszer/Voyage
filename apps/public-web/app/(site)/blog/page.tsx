import { getAllPosts, type Post } from "@/lib/posts";
import { BlogReelExperience, type ReelStory } from "@/components/blog/BlogReelExperience";

export const dynamic = "force-dynamic";

const CURATED_QUOTES: Record<string, { quote: string; polaroidTitle: string; line?: string }> = {
  "whats-the-mission": {
    polaroidTitle: "What's the mission",
    quote: "So what does that tell us? That light is not a guarantee. Only a direction.",
  },
  dopamine: {
    polaroidTitle: "Dopamine",
    line: "A weak mind is a vulnerable mind",
    quote: "VOYAGE begins when you take your attention back.",
  },
  "trail-fun": {
    polaroidTitle: "Trail Fun",
    quote: "We got humbled very quickly.",
  },
  voyage: {
    polaroidTitle: "Voyage",
    quote: "We move by instinct. Follow your nose. That’s enough.",
  },
};

function deriveQuote(post: Post): string {
  const fromDesign = post.design?.previewQuote?.trim();
  if (fromDesign) return fromDesign;
  const curated = CURATED_QUOTES[post.slug]?.quote;
  if (curated) return curated;
  if (post.meta.excerpt?.trim()) return post.meta.excerpt.trim();
  const firstLine = post.content
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith(":::") &&
        !line.startsWith("::") &&
        !line.startsWith("#")
    )
    .map((line) =>
      line
        .replace(/^[-*+>\s]+/, "")
        .replace(/\(\(([^)]+)\)\)/g, "$1")
        .replace(/[*_+~`]/g, "")
        .trim()
    )
    .find((line) => line.length >= 12);
  return firstLine || post.meta.title;
}

function toPolaroidTitle(post: Post): string {
  const curated = CURATED_QUOTES[post.slug]?.polaroidTitle;
  if (curated) return curated;
  const t = post.meta.title.trim();
  if (t === t.toUpperCase() && t.length > 1) {
    return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
  }
  return t;
}

export default async function BlogIndexPage() {
  const posts = getAllPosts();
  const chronological = [...posts].sort(
    (a, b) => a.meta.date.localeCompare(b.meta.date) || a.slug.localeCompare(b.slug)
  );
  const issueNumberBySlug = new Map(chronological.map((p, idx) => [p.slug, idx + 1]));

  const stories: ReelStory[] = posts.map((post) => ({
    issueNumber: issueNumberBySlug.get(post.slug) ?? 1,
    title: post.meta.title.toUpperCase(),
    polaroidTitle: toPolaroidTitle(post),
    slug: post.slug,
    date: post.meta.date,
    line: CURATED_QUOTES[post.slug]?.line ?? (post.meta.excerpt || ""),
    quote: deriveQuote(post),
    coverUrl: post.meta.image ? `/api/blog/${encodeURIComponent(post.slug)}/cover` : null,
  }));

  return <BlogReelExperience stories={stories} />;
}
