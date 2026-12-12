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

// Sessions must finish by closing time.
export const CLOSING_TIME = "21:00";
export const DEFAULT_MINUTES = 60;

const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

// Length of a session in minutes: the package's hours plus the "extra hour" add-on.
export function durationOf(db, { packageId, addons = [] }) {
  const pkg = db.packages.find((p) => p.id === packageId);
  const base = pkg ? Math.round(pkg.hours * 60) : DEFAULT_MINUTES;
  return base + (addons.includes("extra-hour") ? 60 : 0);
}

export function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
}

// Status of every start time on a date for a session of `duration` minutes:
//   "open"     - free for the whole session
//   "booked"   - another session is already running at this start time
//   "conflict" - free to start, but would run into a later session
//   "late"     - would finish after closing time
//   "past" / "blocked"
// Each entry also carries `until` (the session's end time) and, for a
// conflict, `clashAt` (when the next session starts).
export function slotsFor(db, date, { duration = DEFAULT_MINUTES, ignoreBookingId = null } = {}) {
  const today = todayIso();
  const blocked = isBlocked(db, date);
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const taken = db.bookings
    .filter((b) => ACTIVE(b) && b.id !== ignoreBookingId && b.date === date)
    .map((b) => {
      const start = toMinutes(b.time);
      return { start, end: start + durationOf(db, b) };
    });

  return TIME_SLOTS.map((time) => {
    const start = toMinutes(time);
    const end = start + duration;
    const until = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    let status = "open";
    let clashAt = null;
    if (date < today || (date === today && time <= nowTime)) status = "past";
    else if (blocked) status = "blocked";
    else if (taken.some((t) => t.start <= start && start < t.end)) status = "booked";
    else {
      const next = taken.filter((t) => t.start > start && t.start < end).sort((a, b) => a.start - b.start)[0];
      if (next) {
        status = "conflict";
        clashAt = `${String(Math.floor(next.start / 60)).padStart(2, "0")}:${String(next.start % 60).padStart(2, "0")}`;
      } else if (end > toMinutes(CLOSING_TIME)) status = "late";
    }
    return { time, status, until, clashAt };
  });
}

// "a 2 hr session" / "an 8 hr session"
export function aSession(minutes) {
  const d = formatDuration(minutes);
  return `${/^(8|11|18)\b/.test(d) ? "an" : "a"} ${d} session`;
}

// Why a start time can't be chosen, in plain words (null if it can).
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export function slotProblem(slot, date, duration) {
  const when = `${formatTime(slot.time)} on ${formatDate(date)}`;
  switch (slot.status) {
    case "booked":
      return `${when} is already booked. Each time can only be booked once, so please pick another.`;
    case "conflict":
      return `${cap(aSession(duration))} starting at ${when} would overlap another session at ${formatTime(slot.clashAt)}. Pick an earlier time or a shorter package.`;
    case "late":
      return `${cap(aSession(duration))} starting at ${formatTime(slot.time)} would end after closing (${formatTime(CLOSING_TIME)}). Pick an earlier time.`;
    case "blocked":
      return "The studio is closed on that date.";
    case "past":
      return "That time has already passed.";
    default:
      return null;
  }
}

export function dayStatus(db, date, duration = DEFAULT_MINUTES) {
  const slots = slotsFor(db, date, { duration });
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
    const duration = durationOf(db, draft);
    const slot = slotsFor(db, draft.date, { duration }).find((s) => s.time === draft.time);
    if (!slot) errors.push("That time is not offered.");
    else if (slot.status !== "open") errors.push(slotProblem(slot, draft.date, duration));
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
