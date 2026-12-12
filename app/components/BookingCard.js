"use client";

import { categories } from "@/lib/seed";
import { formatDate, formatTime, money } from "@/lib/logic";
import { DEPOSIT_RATE } from "@/lib/seed";
import { StatusBadge } from "./ui";

export default function BookingCard({ db, booking: b, children }) {
  const pkg = db.packages.find((p) => p.id === b.packageId);
  const extras = [
    ...b.addons.map((id) => db.addons.find((a) => a.id === id)?.name),
    ...b.equipment.map((e) => {
      const item = db.equipment.find((x) => x.id === e.id);
      return item ? `${item.name}${e.qty > 1 ? ` × ${e.qty}` : ""}` : null;
    }),
  ].filter(Boolean);
  const deposit = Math.round(b.total * DEPOSIT_RATE);

  return (
    <div className="card booking-card">
      <div>
        <div className="row" style={{ marginBottom: 6 }}>
          <h3 style={{ margin: 0 }}>{pkg?.name ?? "Session"}</h3>
          <StatusBadge status={b.status} />
          <span className={`badge ${b.depositPaid ? "badge-paid" : "badge-unpaid"}`}>
            {b.depositPaid ? "Deposit paid" : `Deposit due ${money(deposit)}`}
          </span>
        </div>
        <div className="booking-meta">
          <span>📅 {formatDate(b.date)} · {formatTime(b.time)}</span>
          {b.category && <span>{categories.find((c) => c.id === b.category)?.name}</span>}
          <span>Total {money(b.total)}</span>
          <span>#{b.id.slice(-8).toUpperCase()}</span>
        </div>
        {extras.length > 0 && <p className="small muted" style={{ margin: "8px 0 0" }}>Includes: {extras.join(", ")}</p>}
        {b.notes && <p className="small" style={{ margin: "6px 0 0" }}>“{b.notes}”</p>}
        {b.moodboard?.length > 0 && (
          <div className="moodboard">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b.moodboard.map((src, i) => <img key={i} src={src} alt={`Inspiration ${i + 1}`} />)}
          </div>
        )}
      </div>
      {children && <div className="row" style={{ alignSelf: "start" }}>{children}</div>}
    </div>
  );
}
