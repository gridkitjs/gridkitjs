import { addDays, type PlainDate } from "@gridkitjs/forms-core";
import { customers } from "../lookup/records";
import {
  PRODUCTS,
  orderFromValues,
  type OrderStatus,
  type Order,
} from "./orders";

/** The last day the seeded orders reach, so every run shows the same year of them. */
const LAST_DAY: PlainDate = "2026-11-30";

const ORDER_COUNT = 320;

/** The customers the seed places orders for: the first 60, so each has a handful. */
const ACTIVE_CUSTOMERS = customers.slice(0, 60);

const DISCOUNTS = [null, null, null, 0.05, 0.1, 0.15, 0.2];

const NOTES = [
  "Deliver to the back entrance",
  "Call before delivery",
  "Invoice to head office",
  "Part of the spring refit",
  "Gift wrap each item",
];

/** A small seeded generator (mulberry32), so the orders are the same on every load. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error("pick needs at least one item");
  }
  return item;
}

/** How far an order placed `age` days ago has come. */
function statusForAge(random: () => number, age: number): OrderStatus {
  if (random() < 0.05) {
    return "cancelled";
  }
  if (age > 30) {
    return "delivered";
  }
  if (age > 10) {
    return random() < 0.7 ? "delivered" : "shipped";
  }
  return pick(random, ["draft", "confirmed", "confirmed", "shipped"]);
}

function seedOrder(random: () => number, index: number, age: number): Order {
  const orderedOn = addDays(LAST_DAY, -age);
  const state = statusForAge(random, age);
  const item = pick(random, PRODUCTS);
  const owner = pick(random, ACTIVE_CUSTOMERS);
  // A few orders keep a field blank, as a back office's records do.
  const blank = random() < 0.06;
  return orderFromValues(`SO-${String(1001 + index)}`, {
    customerId: owner.id,
    product: item.value,
    quantity: 1 + Math.floor(random() * random() * 60),
    unitPrice: item.price,
    discount: pick(random, DISCOUNTS),
    status: state,
    ordered: orderedOn,
    delivery:
      blank || state === "draft" || state === "cancelled"
        ? null
        : addDays(orderedOn, 3 + Math.floor(random() * 12)),
    paid:
      state === "draft"
        ? false
        : state === "delivered"
          ? random() < 0.95
          : random() < 0.5,
    notes: random() < 0.15 ? pick(random, NOTES) : null,
  });
}

/** How many days before `LAST_DAY` each order was placed, oldest first, so the ids rise with the date. */
const ages = Array.from({ length: ORDER_COUNT }, (_unused, index) =>
  Math.floor(seededRandom(10_000 + index)() * 365),
).sort((a, b) => b - a);

/** The orders the page starts with, oldest first. */
export const seedOrders: readonly Order[] = ages.map((age, index) =>
  seedOrder(seededRandom(index + 1), index, age),
);
