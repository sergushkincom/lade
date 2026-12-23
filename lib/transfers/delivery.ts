import type { DeliveryMode } from "./types.ts";

/** The phone button names what the chosen delivery does. */
export function submitLabel(delivery: DeliveryMode) {
  return delivery === "email" ? "Send transfer" : "Create link";
}
