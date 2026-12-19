import { redirect } from "next/navigation";

type PageProps = {
    params: Promise<{
        slug: string;
    }>;
};

export default async function EditPostPage({ params }: PageProps) {
    const { slug } = await params;
    redirect(`/admin/posts/${encodeURIComponent(slug)}/edit`);
}