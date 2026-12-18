import { after, NextResponse } from "next/server";
import { bn } from "@/lib/i18n/bn";
import { notifyOrder } from "@/lib/notify";
import { createOrder } from "@/lib/orders/create";
import { revalidateProduct } from "@/lib/revalidate";

// A route handler rather than a server action: action IDs change on every deploy,
// and a landing page left open across a deploy must still be able to take an order.
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 50_000)
    return NextResponse.json({ error: bn.errors.invalid }, { status: 413 });
  const body: unknown = await request.json().catch(() => null);
  try {
    const result = await createOrder(body, {
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
      userAgent: request.headers.get("user-agent") ?? "",
    });
    if (!result.ok) return NextResponse.json({ error: result.error, quote: result.quote, productId: result.productId }, { status: result.status });
    for (const slug of result.changedSlugs) revalidateProduct([slug]);
    // Telegram and email go out after the customer already has their answer. A retried request
    // finds the channels already claimed and sends nothing.
    after(() => notifyOrder(result.orderId));
    return NextResponse.json({ publicId: result.publicId });
  } catch (error) {
    // Name only: error messages can contain query values, and phone numbers must stay out of logs.
    console.error("order creation failed:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: bn.errors.network }, { status: 500 });
  }
}
