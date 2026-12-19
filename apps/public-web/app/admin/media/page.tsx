import { headers } from "next/headers";
import { getCmsActor, canManageArticles } from "@/lib/admin-auth";
import { listMedia } from "@/lib/media-store";
import MediaLibrary from "./MediaUpload";
export const dynamic = "force-dynamic";
export default async function MediaPage() {
  const actor = await getCmsActor((await headers()).get("cookie") ?? "");
  const canManage = !!actor && canManageArticles(actor);
  let items: ReturnType<typeof listMedia> = []; let error = "";
  try { items = listMedia(); } catch { error = "Media inventory could not be loaded. Check filesystem permissions."; }
  return <div>
    <p className="admin-eyebrow">LIBRARY / FILES</p><h1 className="admin-heading">Media library.</h1>
    <p className="admin-lead">{canManage ? "Upload, tag and organize images." : "Browse available images. Your access is read-only."} Existing public images are read-only. Media is stored on this instance; mount persistent storage when deploying.</p>
    {error && <p role="alert">{error}</p>}
    {canManage ? <MediaLibrary initialItems={items} /> : <section className="admin-card" style={{ marginTop: 24 }}><p className="admin-eyebrow">INVENTORY / {items.length} FILES</p>
      {items.length ? <div className="admin-media-grid">{items.map(item => <a key={item.id} className="admin-media-tile" href={item.url} target="_blank" rel="noreferrer"><img src={item.url} alt={item.name} loading="lazy" /><div>{item.name}<small>{item.folder || "Unfiled"}</small></div></a>)}</div> : <p>No images yet.</p>}
    </section>}
  </div>;
}
