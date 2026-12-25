import Link from "next/link";
import { getStripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;

  let confirmed = false;
  let pending = false;
  let total: string | null = null;
  if (typeof session_id === "string" && session_id) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(session_id);
      confirmed = session.status === "complete" && session.payment_status === "paid";
      pending = session.status === "complete" && session.payment_status === "unpaid";
      if (confirmed && session.amount_total != null) {
        total = `CHF ${(session.amount_total / 100).toFixed(2)}`;
      }
    } catch {
      // An unavailable or invalid session cannot confirm a payment.
    }
  }

  return (
    <main
      className="wrap"
      style={{
        maxWidth: 640,
        minHeight: "100svh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        textAlign: "center",
        paddingBlock: 120,
      }}
    >
      <p className="eyebrow">{confirmed ? "Order confirmed" : "Order status"}</p>
      <h1
        style={{
          fontFamily: "var(--serif)",
          fontWeight: 500,
          fontSize: "clamp(40px,7vw,72px)",
          letterSpacing: "-.02em",
          margin: "16px 0 0",
        }}
      >
        {confirmed ? "Thank you." : pending ? "Payment pending." : "Payment unverified."}
      </h1>
      <p style={{ color: "var(--stone)", marginTop: 18, fontSize: 15.5, lineHeight: 1.7 }}>
        {confirmed
          ? `Payment received.${total ? ` Total ${total}.` : ""}`
          : pending
            ? "Your payment is still processing. Refresh this page later to check its status."
            : "We couldn’t verify your payment. Check your payment records before placing another order."}
      </p>
      <div style={{ marginTop: 36 }}>
        <Link
          href="/"
          className="eyebrow"
          style={{ borderBottom: "1px solid var(--ink)", paddingBottom: 6, color: "var(--ink)" }}
        >
          ← Back to shop
        </Link>
      </div>
    </main>
  );
}
