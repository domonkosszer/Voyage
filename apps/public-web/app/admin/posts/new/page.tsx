import ClientEditor from "../[slug]/edit/ClientEditor";
import { getCmsActor, canWriteArticles, canManageArticles } from "@/lib/admin-auth";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
export default async function NewBlogPostPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const actor = await getCmsActor((await headers()).get("cookie") ?? "");
  if (!actor || !canWriteArticles(actor)) notFound();
  const { type } = await searchParams;
  return <ClientEditor canPublish={canManageArticles(actor)} canDelete={false} defaultCategory={type === "update" ? "Update" : ""} />;
}
