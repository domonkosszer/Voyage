import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { products } from "@/lib/data";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.items) || !body.items.length) {
    return NextResponse.json({ error: "No items provided" }, { status: 400 });
  }

  const origin = req.nextUrl.origin;
  const line_items = [];
  for (const item of body.items) {
    const product = products.find((p) => p.id === item?.id);
    if (!product) return NextResponse.json({ error: "Unknown product" }, { status: 400 });
    const quantity = item.quantity === undefined ? 1 : item.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return NextResponse.json({ error: "Quantity must be an integer from 1 to 10" }, { status: 400 });
    }
    line_items.push({
      quantity,
      price_data: {
        currency: "chf",
        unit_amount: product.price * 100,
        product_data: {
          name: `${product.name} — ${product.line}`,
          images: [`${origin}${product.image}`],
          metadata: { product_id: product.id },
        },
      },
    });
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      // Payment methods (cards, TWINT, Apple/Google Pay) are controlled in the
      // Stripe Dashboard. Enable TWINT there once — no code change needed.
      billing_address_collection: "auto",
      shipping_address_collection: {
        allowed_countries: ["CH", "LI", "DE", "FR", "AT", "IT"],
      },
      success_url: `${origin}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?canceled=1`,
    });

    if (!session.url) throw new Error("Missing checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    console.error("[checkout]", message);
    return NextResponse.json({ error: "Checkout unavailable" }, { status: 503 });
  }
}
