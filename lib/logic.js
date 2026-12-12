// Business rules: pricing, availability and equipment stock.
// Kept separate from storage so the same rules apply in the Supabase version.

import { TIME_SLOTS, DEPOSIT_RATE, isoDate } from "./seed";

export const ACTIVE = (b) => b.status !== "Cancelled";

export function money(n) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function todayIso() {
  return isoDate(new Date());
}

export function formatDate(iso, opts = { weekday: "short", month: "short", day: "numeric", year: "numeric" }) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", opts);
}

export function formatTime(t) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}

// Live price for a package + add-ons + equipment.
export function priceQuote(db, { packageId, addons = [], equipment = [] }) {
  const pkg = db.packages.find((p) => p.id === packageId);
  const lines = [];
  if (pkg) lines.push({ label: pkg.name, amount: pkg.price });
  for (const id of addons) {
    const a = db.addons.find((x) => x.id === id);
    if (a) lines.push({ label: a.name, amount: a.price });
  }
  for (const { id, qty } of equipment) {
    const e = db.equipment.find((x) => x.id === id);
    if (e && qty > 0) lines.push({ label: `${e.name}${qty > 1 ? ` × ${qty}` : ""}`, amount: e.price * qty });
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { lines, total, deposit: Math.round(total * DEPOSIT_RATE) };
}

export function isBlocked(db, date) {
  return db.blockedDates.find((b) => b.date === date) || null;
}

// Status of every time slot on a date: "open", "booked", "past" or "blocked".
export function slotsFor(db, date, ignoreBookingId = null) {
  const today = todayIso();
  const blocked = isBlocked(db, date);
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return TIME_SLOTS.map((time) => {
    let status = "open";
    if (date < today || (date === today && time <= nowTime)) status = "past";
    else if (blocked) status = "blocked";
    else if (
      db.bookings.some((b) => ACTIVE(b) && b.id !== ignoreBookingId && b.date === date && b.time === time)
    )
      status = "booked";
    return { time, status };
  });
}

export function dayStatus(db, date) {
  const slots = slotsFor(db, date);
  if (slots.every((s) => s.status === "past")) return "past";
  if (slots.every((s) => s.status === "blocked")) return "blocked";
  const open = slots.filter((s) => s.status === "open").length;
  if (open === 0) return "full";
  if (open < slots.length) return "partial";
  return "open";
}

// How many units of an item are free on a date.
export function equipmentAvailable(db, equipmentId, date, ignoreBookingId = null) {
  const item = db.equipment.find((e) => e.id === equipmentId);
  if (!item) return 0;
  if (!date) return item.stock;
  const reserved = db.bookings
    .filter((b) => ACTIVE(b) && b.id !== ignoreBookingId && b.date === date)
    .flatMap((b) => b.equipment)
    .filter((e) => e.id === equipmentId)
    .reduce((s, e) => s + e.qty, 0);
  return Math.max(0, item.stock - reserved);
}

// Full server-style check run right before a booking is saved.
// Returns a list of problems; empty means the booking is allowed.
export function validateBooking(db, draft) {
  const errors = [];
  if (!draft.packageId) errors.push("Choose a package.");
  if (!draft.date) errors.push("Choose a date.");
  if (!draft.time) errors.push("Choose a time.");
  if (!draft.name?.trim()) errors.push("Enter your name.");
  if (!/^\S+@\S+\.\S+$/.test(draft.email || "")) errors.push("Enter a valid email address.");
  if (!/^[\d\s()+-]{7,}$/.test(draft.phone || "")) errors.push("Enter a valid phone number.");
  if (draft.date && draft.time) {
    const slot = slotsFor(db, draft.date).find((s) => s.time === draft.time);
    if (!slot) errors.push("That time is not offered.");
    else if (slot.status === "booked")
      errors.push(`Sorry, ${formatDate(draft.date)} at ${formatTime(draft.time)} was just booked by someone else. Please pick another time.`);
    else if (slot.status === "blocked") errors.push("The studio is closed on that date.");
    else if (slot.status === "past") errors.push("That time has already passed.");
  }
  for (const { id, qty } of draft.equipment || []) {
    const free = equipmentAvailable(db, id, draft.date);
    if (qty > free) {
      const e = db.equipment.find((x) => x.id === id);
      errors.push(`Only ${free} × ${e?.name ?? id} left on that date.`);
    }
  }
  return errors;
}

export const STATUS_FLOW = ["Pending", "Confirmed", "Completed"];
