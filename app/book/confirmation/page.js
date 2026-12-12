"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { categories, DEPOSIT_RATE } from "@/lib/seed";
import { formatDate, formatTime, money, priceQuote } from "@/lib/logic";
import { Empty, Loading, StatusBadge } from "../../components/ui";

function Confirmation() {
  const { db, ready, user, payDeposit, getBooking } = useStore();
  const id = useSearchParams().get("id");
  const [b, setB] = useState(undefined);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => setB(await getBooking(id)), [getBooking, id]);
  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  if (!ready || b === undefined) return <Loading label="Loading your booking…" />;
  if (!b)
    return (
      <div className="container narrow">
        <Empty title="Booking not found" action={<Link className="btn" href="/book">Book a session</Link>}>
          The link may be incomplete. Check the address, or book a new session.
        </Empty>
      </div>
    );

  const pkg = db.packages.find((p) => p.id === b.packageId);
  const quote = priceQuote(db, b);
  const deposit = Math.round(b.total * DEPOSIT_RATE);

  return (
    <div className="container narrow">
      <div className="confirm-hero">
        <div className="confirm-check">✓</div>
        <h1>You're booked in, {b.name.split(" ")[0]}!</h1>
        <p className="muted">
          {b.status === "Pending" ? (
            <>Your request is <strong>pending</strong> until the studio confirms it, usually within one business day. </>
          ) : (
            <>Status: <strong>{b.status}</strong>. </>
          )}
          Booking reference <strong>#{b.id.slice(-8).toUpperCase()}</strong>.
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
            <button
              className="btn btn-accent"
              disabled={paying}
              onClick={async () => {
                setPaying(true);
                await payDeposit(b.id);
                await load();
                setPaying(false);
              }}
            >
              {paying ? "Processing…" : `Pay deposit (${money(deposit)})`}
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
      {!user && (
        <p className="muted small" style={{ textAlign: "center", marginTop: 12 }}>
          Sign up with {b.email} and this booking will appear in your account automatically.
        </p>
      )}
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
