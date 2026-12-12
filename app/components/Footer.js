"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";

export default function Footer() {
  const { resetDemo } = useStore();
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <strong>Optics Studios</strong>
          <p className="muted">Pullman, WA · hello@opticsstudios.test · (509) 555-0100</p>
        </div>
        <div className="footer-links">
          <Link href="/gallery">Gallery</Link>
          <Link href="/quiz">Style Quiz</Link>
          <Link href="/book">Book</Link>
          <button
            className="link-btn muted"
            onClick={() => {
              if (confirm("Reset all bookings, galleries and accounts to the sample data?")) resetDemo();
            }}
          >
            Reset demo data
          </button>
        </div>
      </div>
      <p className="made-for">Made for MIS325</p>
    </footer>
  );
}
