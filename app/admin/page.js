"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { durationOf, formatDate, formatTime, money, slotsFor, todayIso } from "@/lib/logic";
import { compressImage } from "@/lib/image";
import BookingCard from "../components/BookingCard";
import Calendar from "../components/Calendar";
import { Empty, Errors, Photo, RequireUser, StatusBadge } from "../components/ui";

const TABS = ["Bookings", "Calendar", "Packages & pricing", "Client galleries"];

function Bookings() {
  const { db, setBookingStatus, payDeposit } = useStore();
  const [filter, setFilter] = useState("Pending");
  const counts = (s) => db.bookings.filter((b) => b.status === s).length;
  const list = db.bookings
    .filter((b) => filter === "All" || b.status === filter)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const upcomingRevenue = db.bookings.filter((b) => b.status === "Confirmed").reduce((s, b) => s + b.total, 0);

  return (
    <>
      <div className="grid grid-4" style={{ marginBottom: 24 }}>
        <div className="stat"><b>{counts("Pending")}</b><span>Waiting for you to confirm</span></div>
        <div className="stat"><b>{counts("Confirmed")}</b><span>Confirmed sessions</span></div>
        <div className="stat"><b>{counts("Completed")}</b><span>Completed</span></div>
        <div className="stat"><b>{money(upcomingRevenue)}</b><span>Confirmed revenue</span></div>
      </div>
      <div className="chips">
        {["Pending", "Confirmed", "Completed", "Cancelled", "All"].map((s) => (
          <button key={s} className={`chip ${filter === s ? "on" : ""}`} onClick={() => setFilter(s)}>
            {s} {s !== "All" && `(${counts(s)})`}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty title={`No ${filter.toLowerCase()} bookings`} />
      ) : (
        <div className="stack">
          {list.map((b) => (
            <BookingCard key={b.id} db={db} booking={b}>
              <div style={{ width: "100%" }}>
                <p className="small" style={{ margin: "0 0 8px" }}>
                  <strong>{b.name}</strong><br />
                  <span className="muted">{b.email}<br />{b.phone}</span>
                </p>
                <div className="row">
                  {b.status === "Pending" && <button className="btn btn-sm" onClick={() => setBookingStatus(b.id, "Confirmed")}>Confirm</button>}
                  {b.status === "Confirmed" && <button className="btn btn-sm" onClick={() => setBookingStatus(b.id, "Completed")}>Mark completed</button>}
                  {!b.depositPaid && b.status !== "Cancelled" && <button className="btn btn-ghost btn-sm" onClick={() => payDeposit(b.id)}>Mark deposit paid</button>}
                  {(b.status === "Pending" || b.status === "Confirmed") && (
                    <button className="btn btn-danger btn-sm" onClick={() => confirm(`Cancel ${b.name}'s booking? The time slot will open up again.`) && setBookingStatus(b.id, "Cancelled")}>Cancel</button>
                  )}
                  {b.status === "Cancelled" && (
                    <button className="btn btn-ghost btn-sm" onClick={() => {
                      const r = slotsFor(db, b.date, { duration: durationOf(db, b), ignoreBookingId: b.id }).find((s) => s.time === b.time);
                      if (r.status !== "open") return alert("That time has been taken or closed since, so this booking can't be restored.");
                      setBookingStatus(b.id, "Pending");
                    }}>Restore</button>
                  )}
                </div>
              </div>
            </BookingCard>
          ))}
        </div>
      )}
    </>
  );
}

function CalendarTab() {
  const { db, blockDate, unblockDate } = useStore();
  const [date, setDate] = useState(todayIso());
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState(null);
  const blocked = db.blockedDates.find((b) => b.date === date);
  const dayBookings = db.bookings.filter((b) => b.date === date && b.status !== "Cancelled").sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="grid grid-2" style={{ alignItems: "start" }}>
      <Calendar db={db} value={date} onChange={(d) => { setDate(d); setMsg(null); }} selectable={["open", "partial", "full", "blocked"]} />
      <div className="stack">
        <div className="card">
          <h3>{formatDate(date, { weekday: "long", month: "long", day: "numeric" })}</h3>
          {blocked ? (
            <>
              <p>Closed: <strong>{blocked.reason}</strong></p>
              <button className="btn btn-ghost btn-sm" onClick={async () => { await unblockDate(date); setMsg({ ok: "Date reopened for booking." }); }}>Reopen this date</button>
            </>
          ) : (
            <>
              {dayBookings.length === 0 ? <p className="muted">No sessions booked.</p> : (
                <ul className="summary-lines">
                  {dayBookings.map((b) => (
                    <li key={b.id}><span>{formatTime(b.time)} · {b.name}</span><StatusBadge status={b.status} /></li>
                  ))}
                </ul>
              )}
              <label className="field" style={{ marginTop: 12 }}>
                <span>Block off this date</span>
                <input className="input" placeholder="Reason (e.g. vacation)" value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
              <button className="btn btn-sm" onClick={async () => {
                const r = await blockDate(date, reason);
                setMsg(r.error ? { error: r.error } : { ok: "Date blocked. Customers can no longer book it." });
                if (!r.error) setReason("");
              }}>Block date</button>
            </>
          )}
          {msg?.error && <Errors errors={msg.error} />}
          {msg?.ok && <div className="alert alert-ok">{msg.ok}</div>}
        </div>
        <div className="card">
          <h3>Blocked dates</h3>
          {db.blockedDates.length === 0 ? <p className="muted">None.</p> : (
            <ul className="summary-lines">
              {db.blockedDates.map((b) => (
                <li key={b.date}>
                  <span>{formatDate(b.date)} · <span className="muted">{b.reason}</span></span>
                  <button className="link-btn small" onClick={() => unblockDate(b.date)}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function PriceInput({ value, onSave, prefix = "$", min = 0 }) {
  const [v, setV] = useState(String(value));
  const [saved, setSaved] = useState(false);
  const dirty = String(value) !== v;
  const valid = v !== "" && Number.isFinite(Number(v)) && Number(v) >= min;
  return (
    <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
      {prefix && <span className="muted">{prefix}</span>}
      <input className="input input-sm" type="number" min={min} value={v} aria-invalid={!valid}
        onChange={(e) => { setV(e.target.value); setSaved(false); }} />
      <button className="btn btn-sm" disabled={!dirty || !valid} onClick={() => { onSave(Math.round(Number(v))); setSaved(true); }}>Save</button>
      {saved && !dirty && <span className="small" style={{ color: "var(--ok)" }}>✓</span>}
    </span>
  );
}

function Catalog() {
  const { db, updateItem } = useStore();
  return (
    <div className="stack">
      <h3 className="section-title" style={{ marginTop: 0 }}>Packages</h3>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Package</th><th>Includes</th><th>Price</th></tr></thead>
          <tbody>
            {db.packages.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.name}</strong></td>
                <td className="muted small">{p.description}</td>
                <td><PriceInput value={p.price} onSave={(price) => updateItem("packages", p.id, { price })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="section-title">Add-ons</h3>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Add-on</th><th>Price</th></tr></thead>
          <tbody>
            {db.addons.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.name}</strong><div className="muted small">{a.description}</div></td>
                <td><PriceInput value={a.price} onSave={(price) => updateItem("addons", a.id, { price })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="section-title">Equipment</h3>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Item</th><th>Price / day</th><th>Units owned</th></tr></thead>
          <tbody>
            {db.equipment.map((e) => (
              <tr key={e.id}>
                <td><strong>{e.name}</strong><div className="muted small">{e.type}</div></td>
                <td><PriceInput value={e.price} onSave={(price) => updateItem("equipment", e.id, { price })} /></td>
                <td><PriceInput value={e.stock} prefix="" onSave={(stock) => updateItem("equipment", e.id, { stock })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Price changes apply to new bookings. Existing bookings keep the total they were booked at.</p>
    </div>
  );
}

function Galleries() {
  const { db, addGalleryPhotos, createGallery, removeGalleryPhoto } = useStore();
  const clients = db.users.filter((u) => u.role === "customer");
  const [selected, setSelected] = useState(db.galleries[0]?.id || "");
  const [form, setForm] = useState({ userId: "", bookingId: "", title: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const gallery = db.galleries.find((g) => g.id === selected);
  const clientBookings = db.bookings.filter((b) => b.userId === form.userId);

  const upload = async (files) => {
    setBusy(true);
    setMsg(null);
    try {
      const urls = await Promise.all([...files].map((f) => compressImage(f, 1200, 0.75)));
      const blobs = await Promise.all(urls.map((u) => fetch(u).then((r) => r.blob())));
      const r = await addGalleryPhotos(gallery.id, blobs);
      setMsg(r.error ? { error: r.error } : { ok: `Uploaded ${blobs.length} photo${blobs.length > 1 ? "s" : ""}. The client can see them now.` });
    } catch (e) {
      setMsg({ error: e.message });
    }
    setBusy(false);
  };

  return (
    <div className="grid admin-galleries">
      <div className="stack">
        <div className="card">
          <h3>Galleries</h3>
          {db.galleries.length === 0 ? <p className="muted">None yet.</p> : (
            <ul className="summary-lines">
              {db.galleries.map((g) => (
                <li key={g.id}>
                  <button className="link-btn" style={{ fontWeight: g.id === selected ? 700 : 400 }} onClick={() => setSelected(g.id)}>{g.title}</button>
                  <span className="muted small">{g.photos.length}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h3>New gallery</h3>
          <label className="field"><span>Client</span>
            <select className="input" value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value, bookingId: "" })}>
              <option value="">Choose a client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
            </select>
          </label>
          {form.userId && (
            <label className="field"><span>Booking</span>
              <select className="input" value={form.bookingId} onChange={(e) => setForm({ ...form, bookingId: e.target.value })}>
                <option value="">Not linked</option>
                {clientBookings.map((b) => <option key={b.id} value={b.id}>{formatDate(b.date)} · {db.packages.find((p) => p.id === b.packageId)?.name}</option>)}
              </select>
            </label>
          )}
          <label className="field"><span>Title</span>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Rivera Headshots" />
          </label>
          <button className="btn btn-sm" onClick={async () => {
            const r = await createGallery(form);
            if (r.error) return setMsg({ error: r.error });
            setSelected(r.id);
            setForm({ userId: "", bookingId: "", title: "" });
            setMsg({ ok: "Gallery created. Upload photos on the right." });
          }}>Create gallery</button>
        </div>
      </div>

      <div className="card">
        {!gallery ? <Empty title="Choose or create a gallery" /> : (
          <>
            <div className="spread">
              <div>
                <h3 style={{ margin: 0 }}>{gallery.title}</h3>
                <p className="muted small" style={{ margin: 0 }}>For {db.users.find((u) => u.id === gallery.userId)?.name} · {gallery.photos.length} photos</p>
              </div>
              <label className="btn btn-accent btn-sm" style={{ cursor: busy ? "wait" : "pointer" }}>
                {busy ? "Compressing…" : "Upload photos"}
                <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
              </label>
            </div>
            <p className="muted small">Photos are shrunk to WebP (max 1200px) before upload to keep within Supabase's 1 GB free storage. They're stored privately: only this client and the studio can open them.</p>
            {msg?.error && <Errors errors={msg.error} />}
            {msg?.ok && <div className="alert alert-ok">{msg.ok}</div>}
            {gallery.photos.length === 0 ? <Empty title="No photos yet">Use Upload photos to add some.</Empty> : (
              <div className="photo-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
                {gallery.photos.map((p) => (
                  <div key={p.id} className="photo-tile">
                    <Photo src={p.url} alt="" />
                    <div className="photo-actions">
                      {p.favorite && <span className="icon-btn fav" title="Client favorite">♥</span>}
                      <button className="icon-btn" aria-label="Remove photo" onClick={() => confirm("Remove this photo from the client's gallery?") && removeGalleryPhoto(gallery.id, p.id)}>🗑</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Admin() {
  const [tab, setTab] = useState(TABS[0]);
  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Studio dashboard</p>
        <h1>Admin</h1>
      </div>
      <div className="tabs">
        {TABS.map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "Bookings" && <Bookings />}
      {tab === "Calendar" && <CalendarTab />}
      {tab === "Packages & pricing" && <Catalog />}
      {tab === "Client galleries" && <Galleries />}
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireUser role="admin">
      <Admin />
    </RequireUser>
  );
}
