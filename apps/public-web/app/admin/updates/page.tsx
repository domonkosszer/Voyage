import Link from "next/link";
import { headers } from "next/headers";
import { getCmsActor, canEditArticle, canWriteArticles } from "@/lib/admin-auth";
import { listArticles } from "@/lib/posts-store";

export const dynamic = "force-dynamic";
export default async function UpdatesPage() {
  const actor = await getCmsActor((await headers()).get("cookie") ?? "");
  const updates = listArticles().filter(post => /^(update|updates|news|announcement|announcements)$/i.test(post.meta.category.trim()))
    .filter(post => post.meta.published || (actor && canEditArticle(actor, post)));
  return <div>
    <p className="admin-eyebrow">CONTENT / POSTS & UPDATES</p>
    <h1 className="admin-heading">Updates.</h1>
    <p className="admin-lead">Announcements and news use the same publishing workflow as articles. Published updates appear on the public blog.</p>
    {actor && canWriteArticles(actor) && <Link className="admin-action" href="/admin/posts/new?type=update">Create an update ↗</Link>}
    <section className="admin-card" style={{ marginTop: 24 }}><p className="admin-eyebrow">{updates.length} UPDATES</p>
      <ul className="admin-list">{updates.map(post => <li key={post.slug}>
        <Link href={actor && canEditArticle(actor, post) ? `/admin/posts/${post.slug}/edit` : `/blog/${post.slug}`}>{post.meta.title}</Link>
        <span>{post.meta.published ? "Published" : post.meta.submitted ? "In review" : "Draft"}</span>
      </li>)}{updates.length === 0 && <li>No updates yet.</li>}</ul>
    </section>
  </div>;
}
