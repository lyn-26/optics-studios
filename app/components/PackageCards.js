"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { packages as fallback } from "@/lib/seed";
import { money } from "@/lib/logic";

// Package cards with current prices from the database (admins can change them).
export default function PackageCards() {
  const { db } = useStore();
  const packages = db?.packages?.length ? db.packages : fallback;
  return (
    <div className="grid grid-4" style={{ marginTop: 16 }}>
      {packages.map((p) => (
        <div key={p.id} className="card">
          <h3>{p.name}</h3>
          <p style={{ fontSize: "1.6rem", fontFamily: "var(--serif)", fontWeight: 700, margin: "4px 0 8px" }}>{money(p.price)}</p>
          <p className="muted small">{p.description}</p>
          <Link href={`/book?package=${p.id}`} className="btn btn-ghost btn-sm">Customize →</Link>
        </div>
      ))}
    </div>
  );
}
