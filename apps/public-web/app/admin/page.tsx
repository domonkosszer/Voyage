import Link from "next/link";
import fs from "node:fs";
import path from "node:path";
import { headers } from "next/headers";
import { listEvents } from "@/lib/events";
import { listArticles } from "@/lib/posts-store";
import { getCmsActor, canEditArticle, canWriteArticles } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
const isUpdate = (category: string) => /^(update|updates|news|announcement|announcements)$/i.test(category.trim());
export default async function AdminPage() {
    const articles = listArticles();
    const published = articles.filter(article => article.meta.published);
    const drafts = articles.filter(article => !article.meta.published);
    const events = listEvents();
    let collections = 0;
    try { collections = fs.readdirSync(path.join(process.cwd(), "public/content/collections"), { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith(".json")).length; } catch { /* No collection directory. */ }
    const actor = await getCmsActor((await headers()).get("cookie") ?? "");
    const recent = articles.filter(article => article.meta.published || (actor && canEditArticle(actor, article)));
    const contentWriter = !!actor && canWriteArticles(actor);
    const manager = actor?.role === "ADMIN" || actor?.role === "SUPER_ADMIN";
    const cards = [
        { title: "Published", count: published.length, href: "/admin/posts", note: "LIVE CONTENT" },
        { title: "Drafts", count: drafts.length, href: "/admin/posts", note: "IN PROGRESS" },
        { title: "Updates", count: articles.filter(a => isUpdate(a.meta.category)).length, href: "/admin/updates", note: "NEWS & ANNOUNCEMENTS" },
        { title: "Media", count: null, href: "/admin/media", note: "ASSET LIBRARY" },
    ];
    return <div>
        <p className="admin-eyebrow">WORKSPACE / OVERVIEW</p>
        <h1 className="admin-heading">Control room.</h1>
        <p className="admin-lead">Your content at a glance. {events.length} events · {collections} collections on this instance.</p>
        <div className="admin-grid admin-overview-grid">{cards.map(card => <section className="admin-card" key={card.title}>
            <p className="admin-eyebrow">{card.note}</p>{card.count !== null && <strong>{card.count}</strong>}
            <h2>{card.title}</h2><Link href={card.href}>View {card.title.toLowerCase()} ↗</Link>
        </section>)}</div>
        <div className="admin-grid admin-overview-bottom">
            <section className="admin-card"><p className="admin-eyebrow">RECENT CONTENT</p><h2 style={{ marginTop: 14 }}>Latest work.</h2>
                <ul className="admin-list">{recent.slice(0, 5).map(article => <li key={article.slug}>
                    <Link href={actor && canEditArticle(actor, article) ? `/admin/posts/${article.slug}/edit` : `/blog/${article.slug}`}>{article.meta.title}</Link><span>{article.meta.published ? "Published" : article.meta.submitted ? "In review" : "Draft"}</span>
                </li>)}{recent.length === 0 && <li>No articles yet.</li>}</ul>
            </section>
            <section className="admin-card"><p className="admin-eyebrow">QUICK ACTIONS</p><h2 style={{ marginTop: 14 }}>What’s next.</h2>
                <ul className="admin-list">
                    {contentWriter && <li><Link href="/admin/posts/new">Write an article ↗</Link></li>}
                    {contentWriter && <li><Link href="/admin/posts/new?type=update">Publish an update ↗</Link></li>}
                    {manager && <li><Link href="/admin/events/new">Add an event ↗</Link></li>}
                    {manager && <li><Link href="/admin/accounts">Manage access ↗</Link></li>}
                    <li><Link href="/admin/media">Browse media ↗</Link></li>
                </ul>
            </section>
        </div>
    </div>;
}
