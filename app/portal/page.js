"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { formatDate, todayIso } from "@/lib/logic";
import BookingCard from "../components/BookingCard";
import { Empty, Photo, RequireUser } from "../components/ui";

function Portal() {
  const { db, user, payDeposit, setBookingStatus, toggleFavorite } = useStore();
  const [tab, setTab] = useState("bookings");
  const [openGallery, setOpenGallery] = useState(null);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [viewer, setViewer] = useState(null);

  const mine = db.bookings
    .filter((b) => b.userId === user.id || b.email.toLowerCase() === user.email.toLowerCase())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = todayIso();
  const upcoming = mine.filter((b) => b.date >= today && b.status !== "Completed" && b.status !== "Cancelled");
  const past = mine.filter((b) => !upcoming.includes(b)).reverse();
  const galleries = db.galleries.filter((g) => g.userId === user.id);
  const gallery = galleries.find((g) => g.id === openGallery);

  return (
    <div className="container">
      <div className="page-head spread">
        <div>
          <p className="eyebrow">My account</p>
          <h1>Hi, {user.name.split(" ")[0]}</h1>
        </div>
        <Link href="/book" className="btn btn-accent">Book another session</Link>
      </div>

      <div className="tabs">
        <button className={tab === "bookings" ? "on" : ""} onClick={() => setTab("bookings")}>My bookings ({mine.length})</button>
        <button className={tab === "galleries" ? "on" : ""} onClick={() => { setTab("galleries"); setOpenGallery(null); }}>My galleries ({galleries.length})</button>
      </div>

      {tab === "bookings" && (
        <>
          <h2 style={{ fontSize: "1.3rem" }}>Upcoming</h2>
          {upcoming.length === 0 ? (
            <Empty title="No upcoming sessions" action={<Link href="/book" className="btn">Book a session</Link>} />
          ) : (
            <div className="stack">
              {upcoming.map((b) => (
                <BookingCard key={b.id} db={db} booking={b}>
                  {!b.depositPaid && <button className="btn btn-accent btn-sm" onClick={() => payDeposit(b.id)}>Pay deposit</button>}
                  {b.status === "Pending" && (
                    <button className="btn btn-danger btn-sm" onClick={() => confirm("Cancel this booking request?") && setBookingStatus(b.id, "Cancelled")}>
                      Cancel
                    </button>
                  )}
                </BookingCard>
              ))}
            </div>
          )}
          <h2 style={{ fontSize: "1.3rem", marginTop: 32 }}>Past & cancelled</h2>
          {past.length === 0 ? (
            <p className="muted">Nothing here yet.</p>
          ) : (
            <div className="stack">
              {past.map((b) => {
                const g = galleries.find((x) => x.bookingId === b.id);
                return (
                  <BookingCard key={b.id} db={db} booking={b}>
                    {g && <button className="btn btn-sm" onClick={() => { setTab("galleries"); setOpenGallery(g.id); }}>View gallery</button>}
                  </BookingCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "galleries" && !gallery && (
        galleries.length === 0 ? (
          <Empty title="No galleries yet">Your photos will appear here after your session, usually within 2 weeks.</Empty>
        ) : (
          <div className="grid grid-3">
            {galleries.map((g) => (
              <button key={g.id} className="card" style={{ padding: 0, overflow: "hidden", textAlign: "left", cursor: "pointer" }} onClick={() => setOpenGallery(g.id)}>
                <div style={{ aspectRatio: "4/3" }}>
                  {g.photos[0] ? <Photo src={g.photos[0].url} alt="" /> : <div className="photo" />}
                </div>
                <div style={{ padding: 16 }}>
                  <h3>{g.title}</h3>
                  <p className="muted small" style={{ margin: 0 }}>
                    {g.date ? formatDate(g.date) : ""} · {g.photos.length} photos · {g.photos.filter((p) => p.favorite).length} favorites
                  </p>
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {tab === "galleries" && gallery && (
        <>
          <div className="spread" style={{ marginBottom: 16 }}>
            <div>
              <button className="link-btn muted small" onClick={() => setOpenGallery(null)}>← All galleries</button>
              <h2 style={{ margin: "6px 0 0" }}>{gallery.title}</h2>
              <p className="muted small" style={{ margin: 0 }}>Private gallery · only you can see these photos</p>
            </div>
            <div className="row">
              <button className={`chip ${onlyFavs ? "on" : ""}`} onClick={() => setOnlyFavs(!onlyFavs)}>
                ♥ Favorites ({gallery.photos.filter((p) => p.favorite).length})
              </button>
            </div>
          </div>
          {(() => {
            const list = gallery.photos.filter((p) => !onlyFavs || p.favorite);
            if (!list.length) return <Empty title={onlyFavs ? "No favorites yet" : "No photos yet"}>{onlyFavs ? "Tap the heart on any photo to save it here." : "The studio hasn't uploaded photos yet."}</Empty>;
            return (
              <div className="photo-grid">
                {list.map((p, i) => (
                  <div key={p.id} className="photo-tile">
                    <Photo src={p.url} alt={`${gallery.title} photo ${i + 1}`} onClick={() => setViewer(p.url)} />
                    <div className="photo-actions">
                      <button className={`icon-btn ${p.favorite ? "fav" : ""}`} aria-label={p.favorite ? "Remove favorite" : "Add favorite"} aria-pressed={p.favorite} onClick={() => toggleFavorite(gallery.id, p.id)}>
                        {p.favorite ? "♥" : "♡"}
                      </button>
                      <a className="icon-btn" href={p.url} download={`optics-${gallery.id}-${i + 1}.jpg`} target="_blank" rel="noreferrer" aria-label="Download">⤓</a>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </>
      )}

      {viewer && (
        <div className="lightbox" onClick={() => setViewer(null)} role="dialog" aria-modal="true">
          <button className="lightbox-close" aria-label="Close">×</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewer} alt="" style={{ maxHeight: "90vh", maxWidth: "100%", borderRadius: 8 }} />
        </div>
      )}
    </div>
  );
}

export default function PortalPage() {
  return (
    <RequireUser>
      <Portal />
    </RequireUser>
  );
}
