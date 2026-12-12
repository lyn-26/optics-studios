"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { categories, styles, DEPOSIT_RATE } from "@/lib/seed";
import { aSession, durationOf, equipmentAvailable, formatDate, formatDuration, formatTime, money, priceQuote, slotProblem, slotsFor, validateBooking } from "@/lib/logic";
import { compressImage } from "@/lib/image";
import Calendar from "../components/Calendar";
import { Errors, Loading } from "../components/ui";

const STEPS = ["Package", "Date & time", "Add-ons & gear", "Your details"];
const DRAFT_KEY = "optics-draft";

const emptyDraft = {
  category: "",
  style: "",
  packageId: "",
  date: "",
  time: "",
  addons: [],
  equipment: [],
  name: "",
  email: "",
  phone: "",
  notes: "",
  moodboard: [],
};

function Booking() {
  const { db, ready, user, createBooking, refreshAvailability } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(emptyDraft);
  const [errors, setErrors] = useState([]);
  const [slotMsg, setSlotMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const loaded = useRef(false);

  // Restore the draft (survives the login detour), then apply link params.
  useEffect(() => {
    if (!ready || loaded.current) return;
    loaded.current = true;
    let d = { ...emptyDraft };
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (saved) d = { ...d, ...JSON.parse(saved) };
    } catch {}
    const pkg = params.get("package");
    const cat = params.get("category");
    const sty = params.get("style");
    if (pkg && db.packages.some((p) => p.id === pkg)) d.packageId = pkg;
    if (cat) d.category = cat;
    if (sty) d.style = sty;
    if (user) {
      d.name ||= user.name;
      d.email ||= user.email;
      d.phone ||= user.phone;
    }
    setDraft(d);
  }, [ready, db, params, user]);

  useEffect(() => {
    if (loaded.current) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, moodboard: [] }));
  }, [draft]);

  // Price "pops" when it changes.
  const quote = ready ? priceQuote(db, draft) : { lines: [], total: 0, deposit: 0 };
  const [pop, setPop] = useState(0);
  const lastTotal = useRef(quote.total);
  useEffect(() => {
    if (lastTotal.current !== quote.total) setPop((p) => p + 1);
    lastTotal.current = quote.total;
  }, [quote.total]);

  if (!ready) return <Loading />;

  // Applies changes; if the package or add-ons make the session too long for
  // the chosen time, the time is cleared and the customer is told why.
  const set = (changes) => {
    setErrors([]);
    const next = { ...draft, ...changes };
    if (next.date && next.time && !("time" in changes)) {
      const len = durationOf(db, next);
      const slot = slotsFor(db, next.date, { duration: len }).find((s) => s.time === next.time);
      if (slot && slot.status !== "open") {
        next.time = "";
        setErrors([`${slotProblem(slot, next.date, len)} Your time was cleared — choose a new one in step 2.`]);
      }
    }
    setDraft(next);
  };
  const toggleAddon = (id) =>
    set({ addons: draft.addons.includes(id) ? draft.addons.filter((a) => a !== id) : [...draft.addons, id] });
  const qtyOf = (id) => draft.equipment.find((e) => e.id === id)?.qty || 0;
  const setQty = (id, qty) =>
    set({ equipment: [...draft.equipment.filter((e) => e.id !== id), ...(qty > 0 ? [{ id, qty }] : [])] });

  const pkg = db.packages.find((p) => p.id === draft.packageId);
  const duration = durationOf(db, draft);
  const slots = draft.date ? slotsFor(db, draft.date, { duration }) : [];

  const stepValid = [
    !!draft.packageId,
    !!draft.date && !!draft.time,
    true,
    true,
  ];

  const goTo = (i) => {
    for (let s = 0; s < i; s++) if (!stepValid[s]) return setStep(s);
    if (i === 1) refreshAvailability(); // show the latest booked times
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onDate = (date) => {
    setSlotMsg("");
    // Drop gear that isn't free on the new date.
    const equipment = draft.equipment
      .map((e) => ({ ...e, qty: Math.min(e.qty, equipmentAvailable(db, e.id, date)) }))
      .filter((e) => e.qty > 0);
    set({ date, time: "", equipment });
  };

  const onMood = async (files) => {
    const room = 3 - draft.moodboard.length;
    const picked = [...files].slice(0, room);
    try {
      const urls = await Promise.all(picked.map((f) => compressImage(f, 500, 0.7)));
      set({ moodboard: [...draft.moodboard, ...urls] });
    } catch (e) {
      setErrors([e.message]);
    }
  };

  const submit = async () => {
    const problems = validateBooking(db, draft);
    if (problems.length) {
      setErrors(problems);
      if (problems.some((p) => /booked|overlap|closing|time/i.test(p))) setStep(1);
      return;
    }
    setSubmitting(true);
    const r = await createBooking(draft);
    setSubmitting(false);
    if (r.error) {
      setErrors(r.error);
      if (r.error.some((p) => /booked|overlap|closing/i.test(p))) {
        set({ time: "" });
        setStep(1);
        setErrors(r.error);
      }
      return;
    }
    sessionStorage.removeItem(DRAFT_KEY);
    router.push(`/book/confirmation?id=${r.booking.id}`);
  };

  const suggested = draft.category ? db.packages.filter((p) => p.categories.includes(draft.category)).map((p) => p.id) : [];

  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Book a session</p>
        <h1>Build your package</h1>
        {draft.style && (
          <p>
            Style from your quiz: <strong>{styles.find((s) => s.id === draft.style)?.name}</strong>
          </p>
        )}
      </div>

      <div className="stepper" role="tablist">
        {STEPS.map((s, i) => (
          <button key={s} role="tab" aria-selected={step === i} className={`${step === i ? "on" : ""} ${i < step ? "done" : ""}`} onClick={() => goTo(i)}>
            <b>Step {i + 1}</b>
            {s}
          </button>
        ))}
      </div>

      <div className="book-layout">
        <div>
          <Errors errors={errors} />

          {step === 0 && (
            <>
              <label className="field" style={{ maxWidth: 340 }}>
                <span>What are we photographing?</span>
                <select className="input" value={draft.category} onChange={(e) => set({ category: e.target.value })}>
                  <option value="">Choose a session type…</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <h3 className="section-title">Choose a package</h3>
              <div className="grid grid-2">
                {db.packages.map((p) => (
                  <label key={p.id} className={`select-card ${draft.packageId === p.id ? "on" : ""}`}>
                    <input type="radio" name="package" checked={draft.packageId === p.id} onChange={() => set({ packageId: p.id })} />
                    <span className="price">{money(p.price)}</span>
                    <strong>{p.name}</strong>
                    {suggested.includes(p.id) && <span className="badge badge-confirmed" style={{ marginLeft: 8 }}>Good fit</span>}
                    <p className="muted small" style={{ margin: "6px 0 0" }}>{p.description}</p>
                  </label>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h3 className="section-title" style={{ marginTop: 0 }}>Pick a date</h3>
              <Calendar db={db} value={draft.date} onChange={onDate} duration={duration} />
              <p className="muted small" style={{ marginTop: 8 }}>
                Showing availability for {aSession(duration)}. Days and times are checked against the full length of your session.
              </p>
              {draft.date && (
                <>
                  <h3 className="section-title">Times on {formatDate(draft.date)}</h3>
                  <div className="slots">
                    {slots.map((s) => (
                      <button
                        key={s.time}
                        type="button"
                        className={`slot ${s.status} ${draft.time === s.time ? "on" : ""}`}
                        aria-disabled={s.status !== "open"}
                        onClick={() => {
                          const problem = slotProblem(s, draft.date, duration);
                          if (problem) {
                            setSlotMsg(problem);
                            return;
                          }
                          setSlotMsg("");
                          set({ time: s.time });
                        }}
                      >
                        {formatTime(s.time)}
                        <small>{{ booked: "Booked", conflict: "Overlaps", late: "Too late", past: "Passed", blocked: "Closed" }[s.status] ?? `Until ${formatTime(s.until)}`}</small>
                      </button>
                    ))}
                  </div>
                  {slotMsg && <div className="alert alert-error" role="alert">{slotMsg}</div>}
                </>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="section-title" style={{ marginTop: 0 }}>Add-on services</h3>
              <div className="grid grid-2">
                {db.addons.map((a) => (
                  <label key={a.id} className={`select-card ${draft.addons.includes(a.id) ? "on" : ""}`}>
                    <input type="checkbox" checked={draft.addons.includes(a.id)} onChange={() => toggleAddon(a.id)} />
                    <span className="price">+{money(a.price)}</span>
                    <strong>{draft.addons.includes(a.id) ? "✓ " : ""}{a.name}</strong>
                    <p className="muted small" style={{ margin: "6px 0 0" }}>{a.description}</p>
                  </label>
                ))}
              </div>

              <h3 className="section-title">Rent equipment for {draft.date ? formatDate(draft.date) : "your session"}</h3>
              <p className="muted small">Stock is shown for your session date. Gear booked by someone else that day isn't available.</p>
              {db.equipment.map((e) => {
                const free = equipmentAvailable(db, e.id, draft.date);
                const q = qtyOf(e.id);
                return (
                  <div key={e.id} className="equip-row">
                    <div>
                      <strong>{e.name}</strong> <span className="muted small">· {money(e.price)}/day</span>
                      <div className={`stock ${free === 0 ? "out" : "muted"}`}>
                        {free === 0 ? "Unavailable on this date" : `${free} of ${e.stock} available`}
                      </div>
                    </div>
                    <div className="qty" aria-label={`Quantity of ${e.name}`}>
                      <button type="button" disabled={q === 0} onClick={() => setQty(e.id, q - 1)} aria-label="Fewer">−</button>
                      <span>{q}</span>
                      <button type="button" disabled={q >= free} onClick={() => setQty(e.id, q + 1)} aria-label="More">+</button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {step === 3 && (
            <>
              {!user && (
                <div className="alert alert-info">
                  Have an account? <Link href="/login?next=/book">Log in</Link> to see this booking in My Account. Or continue as a guest.
                </div>
              )}
              <div className="grid grid-2" style={{ gap: "0 16px" }}>
                <label className="field">
                  <span>Full name</span>
                  <input className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
                </label>
                <label className="field">
                  <span>Phone</span>
                  <input className="input" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" inputMode="tel" />
                </label>
              </div>
              <label className="field">
                <span>Email</span>
                <input className="input" type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" />
              </label>
              <label className="field">
                <span>Anything we should know? <span className="muted">(optional)</span></span>
                <textarea className="input" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Location ideas, number of people, special requests…" />
              </label>
              <div className="field">
                <span>Mood board <span className="muted">(optional, up to 3 inspiration photos)</span></span>
                <div className="moodboard">
                  {draft.moodboard.map((src, i) => (
                    <div key={i} className="mood-item">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Inspiration ${i + 1}`} />
                      <button type="button" aria-label="Remove" onClick={() => set({ moodboard: draft.moodboard.filter((_, j) => j !== i) })}>×</button>
                    </div>
                  ))}
                </div>
                {draft.moodboard.length < 3 && (
                  <input type="file" accept="image/*" multiple style={{ marginTop: 8 }} onChange={(e) => { onMood(e.target.files); e.target.value = ""; }} />
                )}
              </div>
            </>
          )}

          <div className="spread" style={{ marginTop: 24 }}>
            {step > 0 ? <button className="btn btn-ghost" onClick={() => goTo(step - 1)}>← Back</button> : <span />}
            {step < STEPS.length - 1 ? (
              <button className="btn" disabled={!stepValid[step]} onClick={() => goTo(step + 1)}>
                Continue →
              </button>
            ) : (
              <button className="btn btn-accent" disabled={submitting} onClick={submit}>
                {submitting ? "Booking…" : "Request booking"}
              </button>
            )}
          </div>
        </div>

        <aside className="card summary" aria-live="polite">
          <p className="eyebrow">Your session</p>
          {pkg ? (
            <>
              <p style={{ margin: 0 }}>
                {draft.category && <>{categories.find((c) => c.id === draft.category)?.name} · </>}
                {draft.date ? `${formatDate(draft.date)}${draft.time ? ` at ${formatTime(draft.time)}` : ""}` : <span className="muted">No date yet</span>}
              </p>
              <p className="muted small" style={{ margin: "4px 0 0" }}>
                Session length: {formatDuration(duration)}{draft.time ? ` (until ${formatTime(slotsFor(db, draft.date, { duration }).find((x) => x.time === draft.time)?.until ?? draft.time)})` : ""}
              </p>
              <ul className="summary-lines">
                {quote.lines.map((l) => (
                  <li key={l.label}><span>{l.label}</span><span>{money(l.amount)}</span></li>
                ))}
              </ul>
              <div className="summary-total">
                <span>Total</span>
                <span key={pop} className="price-pop">{money(quote.total)}</span>
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>
                {Math.round(DEPOSIT_RATE * 100)}% deposit ({money(quote.deposit)}) holds your date once the studio confirms.
              </p>
            </>
          ) : (
            <p className="muted">Choose a package to see your price.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Booking />
    </Suspense>
  );
}
