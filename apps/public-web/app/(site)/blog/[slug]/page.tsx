import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllPosts, getPostBySlug } from "@/lib/posts";
import { ArticleContent } from "@/components/blog/ArticleContent";
import { EditorialShell } from "@/components/blog/EditorialShell";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function formatEditorialDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIdx];
  if (!month || !day) return iso;
  return `${day} ${month} ${year}`;
}

function estimateReadingMinutes(markdown: string): number {
  const plain = markdown
    .replace(/^:::[a-z-]+(?:\s+[a-z-]+)?$/gim, " ")
    .replace(/^:::$/gm, " ")
    .replace(/^::[a-z-]+\[[^\]]*\]$/gim, " ")
    .replace(/^::[a-z-]+$/gim, " ")
    .replace(/[#*_~`>|[\]()]/g, " ");
  const words = plain.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const post = getPostBySlug((await params).slug);
  return post
    ? {
        title: post.meta.seoTitle || `${post.meta.title} — VOYAGE`,
        description: post.meta.seoDescription || post.meta.excerpt,
      }
    : {};
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;

  const post = getPostBySlug(slug);
  if (!post) notFound();

  const allPosts = getAllPosts();
  const chronological = [...allPosts].sort((a, b) => a.meta.date.localeCompare(b.meta.date));
  const issueIdx = chronological.findIndex((p) => p.slug === post.slug);
  const issueNumber = issueIdx >= 0 ? String(issueIdx + 1).padStart(3, "0") : undefined;

  const currentIdx = allPosts.findIndex((p) => p.slug === post.slug);
  const nextPost =
    allPosts.length > 1 && currentIdx >= 0
      ? allPosts[(currentIdx + 1) % allPosts.length]
      : null;

  const { meta, content, design } = post;
  const coverUrl = meta.image ? `/api/blog/${encodeURIComponent(post.slug)}/cover` : null;

  return (
    <EditorialShell
      title={meta.title}
      excerpt={meta.excerpt}
      dateLabel={formatEditorialDate(meta.date)}
      dateIso={meta.date}
      author={meta.author}
      category={meta.category}
      readingTimeMinutes={estimateReadingMinutes(content)}
      issueNumber={issueNumber}
      coverUrl={coverUrl}
      design={design}
      nextStory={nextPost ? { slug: nextPost.slug, title: nextPost.meta.title } : null}
    >
      <ArticleContent content={content} />
    </EditorialShell>
  );
}
