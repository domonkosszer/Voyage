"use client";
import { useState } from "react";

export default function BuyButton({ id }: { id: string }) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function buy() {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ id, quantity: 1 }] }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error("Checkout unavailable");
      window.location.href = data.url;
    } catch {
      setFailed(true);
      setLoading(false);
    }
  }

  return (
    <button type="button" className="add" onClick={buy} disabled={loading} aria-live="polite" data-failed={failed}>
      {loading ? "Redirecting…" : failed ? "Checkout failed. Retry" : "Buy now"}
    </button>
  );
}
