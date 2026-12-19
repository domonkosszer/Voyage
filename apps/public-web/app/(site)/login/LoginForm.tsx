"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
export default function LoginForm() {
    const router = useRouter();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); setBusy(true); setError("");
        const form = new FormData(e.currentTarget);
        try {
            const res = await fetch("/api/session/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: form.get("username"), password: form.get("password") }) });
            if (!res.ok) { const data = await res.json(); setError(data.error || "Sign in failed"); return; }
            router.replace("/admin"); router.refresh();
        } catch { setError("Authentication service unavailable. Try again later."); }
        finally { setBusy(false); }
    }
    return <form onSubmit={submit} className="office-form"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required maxLength={256} /><label htmlFor="password">Password</label><input id="password" type="password" name="password" autoComplete="current-password" required /><div aria-live="polite">{error && <p role="alert" className="office-error">{error}</p>}</div><button disabled={busy} type="submit">{busy ? "Signing in…" : "Enter workspace →"}</button></form>;
}
