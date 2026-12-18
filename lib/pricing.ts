// Pure money logic, used by both the checkout form (display) and createOrder (charging).
export type Zone = "inside_dhaka" | "outside_dhaka";
export type DeliveryCharges = { insideDhaka: number; outsideDhaka: number };
export type DeliveryRule = { mode: "default" | "free" | "custom"; insideDhaka: number | null; outsideDhaka: number | null };
export type PricedItem = { unitPrice: number; qty: number; delivery: DeliveryRule };

function chargeFor(rule: DeliveryRule, zone: Zone, defaults: DeliveryCharges): number {
  const key = zone === "inside_dhaka" ? "insideDhaka" : "outsideDhaka";
  if (rule.mode === "free") return 0;
  if (rule.mode === "custom") return rule[key] ?? defaults[key];
  return defaults[key];
}

/** The order pays the highest charge among its items, once. */
export function deliveryCharge(items: Pick<PricedItem, "delivery">[], zone: Zone, defaults: DeliveryCharges): number {
  return items.reduce((max, item) => Math.max(max, chargeFor(item.delivery, zone, defaults)), 0);
}

export function orderTotals(items: PricedItem[], zone: Zone, defaults: DeliveryCharges) {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const delivery = deliveryCharge(items, zone, defaults);
  return { subtotal, deliveryCharge: delivery, total: subtotal + delivery };
}
