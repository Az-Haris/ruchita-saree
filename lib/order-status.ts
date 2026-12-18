import type { OrderStatus } from "./models/order";

// Cancelled and returned are final: stock has been settled, so they cannot be reopened.
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned", "cancelled"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};
export const canMove = (from: OrderStatus, to: OrderStatus) => TRANSITIONS[from].includes(to);
