import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { deliveryCharge, orderTotals, type DeliveryRule } from "@/lib/pricing";

const defaults = { insideDhaka: 120, outsideDhaka: 150 };
const std: DeliveryRule = { mode: "default", insideDhaka: null, outsideDhaka: null };
const free: DeliveryRule = { mode: "free", insideDhaka: null, outsideDhaka: null };
const custom = (i: number, o: number): DeliveryRule => ({ mode: "custom", insideDhaka: i, outsideDhaka: o });
const charge = (rules: DeliveryRule[], zone: "inside_dhaka" | "outside_dhaka") =>
  deliveryCharge(rules.map((delivery) => ({ delivery })), zone, defaults);

describe("delivery rules", () => {
  it.each([
    ["default inside", [std], "inside_dhaka", 120],
    ["default outside", [std], "outside_dhaka", 150],
    ["free", [free], "outside_dhaka", 0],
    ["custom inside", [custom(60, 100)], "inside_dhaka", 60],
    ["custom outside", [custom(60, 100)], "outside_dhaka", 100],
    ["custom zero", [custom(0, 0)], "inside_dhaka", 0],
    ["mixed takes the highest", [free, custom(60, 100), std], "inside_dhaka", 120],
    ["custom above default wins", [std, custom(200, 300)], "outside_dhaka", 300],
    ["charged once, not per item", [std, std, std], "inside_dhaka", 120],
    ["all free", [free, free], "inside_dhaka", 0],
  ] as const)("%s", (_name, rules, zone, expected) => {
    expect(charge([...rules], zone)).toBe(expected);
  });
});

describe("orderTotals", () => {
  it("adds quantities and one delivery charge", () => {
    expect(orderTotals([{ unitPrice: 4500, qty: 2, delivery: std }, { unitPrice: 1999, qty: 1, delivery: free }], "outside_dhaka", defaults))
      .toEqual({ subtotal: 10999, deliveryCharge: 150, total: 11149 });
  });
});

describe("formatPrice", () => {
  it.each([[0, "৳0"], [950, "৳950"], [4500, "৳4,500"], [125000, "৳1,25,000"]])("%i", (n, s) => expect(formatPrice(n)).toBe(s));
});
