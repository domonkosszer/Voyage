"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function LogoutButton() {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    return <button disabled={busy} onClick={async () => { setBusy(true); try { await fetch("/api/session/logout", { method: "POST" }); } finally { router.replace("/login"); router.refresh(); } }} type="button">{busy ? "Signing out…" : "Sign out →"}</button>;
}
