"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { equipmentAvailable, money, todayIso } from "@/lib/logic";
import { Loading } from "../components/ui";

export default function EquipmentPage() {
  const { db, ready } = useStore();
  const [date, setDate] = useState(todayIso());
  if (!ready) return <Loading />;

  const types = [...new Set(db.equipment.map((e) => e.type))];

  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Rent or borrow</p>
        <h1>Equipment</h1>
        <p>
          The same gear we use on our shoots. Add any of it to your booking for your session day, or check what's free
          on a date below.
        </p>
      </div>

      <label className="field" style={{ maxWidth: 260 }}>
        <span>Check availability on</span>
        <input type="date" className="input" value={date} min={todayIso()} onChange={(e) => setDate(e.target.value)} />
      </label>

      {types.map((t) => (
        <section key={t} style={{ marginBottom: 28 }}>
          <h3 className="section-title">{t}</h3>
          <div className="grid grid-3">
            {db.equipment.filter((e) => e.type === t).map((e) => {
              const free = equipmentAvailable(db, e.id, date);
              return (
                <div key={e.id} className="card">
                  <div className="spread">
                    <h3 style={{ margin: 0 }}>{e.name}</h3>
                    <strong>{money(e.price)}<span className="muted small">/day</span></strong>
                  </div>
                  <p className="muted small" style={{ margin: "6px 0 10px" }}>{e.description}</p>
                  <span className={`stock ${free === 0 ? "out" : ""}`}>
                    {free === 0 ? "Fully reserved on this date" : `${free} of ${e.stock} available on this date`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <Link href="/book" className="btn btn-accent">Add equipment to a booking</Link>
    </div>
  );
}
