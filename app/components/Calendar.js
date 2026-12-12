"use client";

import { useState } from "react";
import { isoDate } from "@/lib/seed";
import { dayStatus, isBlocked, todayIso } from "@/lib/logic";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Month calendar coloured by availability. `selectable` = which day statuses
// can be clicked (admins can click any future day to block it).
export default function Calendar({ db, value, onChange, duration, selectable = ["open", "partial"] }) {
  const start = value ? new Date(value + "T00:00") : new Date();
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const today = todayIso();

  const first = new Date(month);
  const days = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) days.push(isoDate(new Date(month.getFullYear(), month.getMonth(), d)));

  const thisMonth = new Date();
  const canGoBack = month > new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 1);

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="btn btn-ghost btn-sm" disabled={!canGoBack} aria-label="Previous month"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
        <strong>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong>
        <button className="btn btn-ghost btn-sm" aria-label="Next month"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
      </div>
      <div className="cal-grid">
        {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
        {days.map((date, i) => {
          if (!date) return <div key={`x${i}`} />;
          const status = dayStatus(db, date, duration);
          const blocked = isBlocked(db, date);
          const label = {
            past: "Past",
            blocked: `Closed${blocked ? `: ${blocked.reason}` : ""}`,
            full: "Fully booked",
            partial: "Some times left",
            open: "Open",
          }[status];
          return (
            <button
              key={date}
              type="button"
              title={label}
              aria-label={`${date}: ${label}`}
              disabled={!selectable.includes(status)}
              className={`cal-day ${status} ${value === date ? "on" : ""} ${date === today ? "today" : ""}`}
              onClick={() => onChange(date)}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="cal-legend">
        <span><i style={{ background: "var(--ok)" }} />Open</span>
        <span><i style={{ background: "var(--warn)" }} />Some times left</span>
        <span><i style={{ background: "#e8e1d7" }} />Fully booked</span>
        <span><i style={{ background: "#e4dbcf" }} />Closed</span>
      </div>
    </div>
  );
}
