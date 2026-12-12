"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { categories } from "@/lib/seed";
import { formatDate, formatTime, money, priceQuote } from "@/lib/logic";
import { Empty, Loading, StatusBadge } from "../../components/ui";

function Confirmation() {
  const { db, ready, user, payDeposit } = useStore();
  const id = useSearchParams().get("id");
  if (!ready) return <Loading />;
  const b = db.bookings.find((x) => x.id === id);
  if (!b)
    return (
      <div className="container narrow">
        <Empty title="Booking not found" action={<Link className="btn" href="/book">Book a session</Link>}>
          The link may be wrong, or the demo data was reset.
        </Empty>
      </div>
    );

  const pkg = db.packages.find((p) => p.id === b.packageId);
  const quote = priceQuote(db, b);

  return (
    <div className="container narrow">
      <div className="confirm-hero">
        <div className="confirm-check">✓</div>
        <h1>You're booked in, {b.name.split(" ")[0]}!</h1>
        <p className="muted">
          Your request is <strong>pending</strong> until the studio confirms it, usually within one business day.
          Booking reference <strong>#{b.id.toUpperCase()}</strong>.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{pkg?.name}</h3>
          <StatusBadge status={b.status} />
        </div>
        <dl className="kv">
          <dt>Date</dt><dd>{formatDate(b.date)} at {formatTime(b.time)}</dd>
          {b.category && (<><dt>Session</dt><dd>{categories.find((c) => c.id === b.category)?.name}</dd></>)}
          <dt>Contact</dt><dd>{b.email} · {b.phone}</dd>
          {b.notes && (<><dt>Notes</dt><dd>{b.notes}</dd></>)}
        </dl>
        <ul className="summary-lines" style={{ marginTop: 16 }}>
          {quote.lines.map((l) => (
            <li key={l.label}><span>{l.label}</span><span>{money(l.amount)}</span></li>
          ))}
        </ul>
        <div className="summary-total"><span>Total</span><span>{money(b.total)}</span></div>
        {b.moodboard?.length > 0 && (
          <>
            <p className="small muted" style={{ margin: "16px 0 0" }}>Your mood board</p>
            <div className="moodboard">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {b.moodboard.map((src, i) => <img key={i} src={src} alt={`Inspiration ${i + 1}`} />)}
            </div>
          </>
        )}
        <div className="spread" style={{ marginTop: 20 }}>
          {b.depositPaid ? (
            <span className="badge badge-paid">Deposit paid ✓</span>
          ) : (
            <button className="btn btn-accent" onClick={() => payDeposit(b.id)}>
              Pay deposit ({money(quote.deposit)})
            </button>
          )}
          <span className="muted small">Demo only: no real payment is taken.</span>
        </div>
      </div>

      <div className="row" style={{ marginTop: 24, justifyContent: "center" }}>
        {user ? (
          <Link href="/portal" className="btn">View in My Account</Link>
        ) : (
          <Link href="/login?next=/portal" className="btn">Create an account to track it</Link>
        )}
        <Link href="/expect" className="btn btn-ghost">What to expect</Link>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Confirmation />
    </Suspense>
  );
}
