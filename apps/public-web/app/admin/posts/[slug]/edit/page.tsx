import ClientEditor from "./ClientEditor";
import { getCmsActor, canEditArticle, canManageArticles } from "@/lib/admin-auth";
import { readArticle, validSlug } from "@/lib/posts-store";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

export default async function Page({
                                       params,
                                   }: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const actor = await getCmsActor((await headers()).get("cookie") ?? "");
    const article = validSlug(slug) && readArticle(slug);
    if (!actor || !article || !canEditArticle(actor, article)) notFound();
    return <ClientEditor slug={slug} canPublish={canManageArticles(actor)} canDelete={canManageArticles(actor)} />;
}