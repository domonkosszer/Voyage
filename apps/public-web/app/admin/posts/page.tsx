import Link from "next/link";
import { listArticles } from "@/lib/posts-store";
import { getCmsActor, canEditArticle, canWriteArticles } from "@/lib/admin-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function AdminPostsPage() {
  const actor = await getCmsActor((await headers()).get("cookie") ?? "");
  if (!actor) redirect("/login");
  const articles = listArticles();
  return <main className="mx-auto max-w-5xl p-6"><div className="mb-6 flex items-center justify-between"><h1 className="text-3xl font-semibold">Articles</h1>{canWriteArticles(actor) && <Link href="/admin/posts/new" className="rounded bg-black px-4 py-2 text-white">New article</Link>}</div><ul className="divide-y rounded border">{articles.map(post => <li key={post.slug} className="flex items-center justify-between gap-4 p-4"><div><strong>{post.meta.title}</strong><p className="text-sm text-neutral-500">{post.meta.date} · {post.meta.category || "Uncategorized"} · {post.meta.published ? "Published" : post.meta.submitted ? "Submitted" : "Draft"}</p></div><div className="flex gap-3">{canEditArticle(actor, post) && <Link href={`/admin/posts/${post.slug}/edit`} className="underline">Edit</Link>}{post.meta.published && <Link href={`/blog/${post.slug}`} className="underline">View</Link>}</div></li>)}</ul></main>;
}
