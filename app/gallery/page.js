"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { styles } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { Empty, Loading, Photo } from "../components/ui";

function Gallery() {
  const params = useSearchParams();
  const router = useRouter();
  const category = params.get("category") || "all";
  const style = params.get("style") || "all";
  const [openIndex, setOpenIndex] = useState(null);
  const { db } = useStore();
  const photos = db?.photos;
  const categories = db?.categories || [];

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params.toString());
    if (value === "all") next.delete(key);
    else next.set(key, value);
    router.replace(`/gallery${next.toString() ? `?${next}` : ""}`, { scroll: false });
  };

  const shown = useMemo(
    () => (photos || []).filter((p) => (category === "all" || p.category === category) && (style === "all" || p.style === style)),
    [photos, category, style]
  );
  const current = openIndex !== null ? shown[openIndex] : null;
  const cat = categories.find((c) => c.id === category);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpenIndex(null);
      if (e.key === "ArrowRight") setOpenIndex((i) => (i + 1) % shown.length);
      if (e.key === "ArrowLeft") setOpenIndex((i) => (i - 1 + shown.length) % shown.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex, shown.length]);

  if (!photos) return <Loading label="Loading the portfolio…" />;

  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Portfolio</p>
        <h1>Gallery</h1>
        <p>{cat ? cat.blurb : "Browse past projects by event type and by shooting style. Click any photo for the story behind it."}</p>
      </div>

      <div className="chips" role="group" aria-label="Filter by category">
        <span className="chip-label">Event</span>
        {[{ id: "all", name: "All" }, ...categories].map((c) => (
          <button key={c.id} className={`chip ${category === c.id ? "on" : ""}`} onClick={() => setFilter("category", c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Filter by style" style={{ marginBottom: 24 }}>
        <span className="chip-label">Style</span>
        {[{ id: "all", name: "All styles" }, ...styles].map((s) => (
          <button key={s.id} className={`chip ${style === s.id ? "on" : ""}`} onClick={() => setFilter("style", s.id)}>
            {s.name}
          </button>
        ))}
      </div>

      <p className="muted small">{shown.length} {shown.length === 1 ? "project" : "projects"}</p>

      {shown.length === 0 ? (
        <Empty
          title="No projects match these filters yet"
          action={<button className="btn btn-ghost" onClick={() => router.replace("/gallery")}>Clear filters</button>}
        >
          Try another style, or ask us about it when you book.
        </Empty>
      ) : (
        <div className="masonry">
          {shown.map((p, i) => (
            <button key={p.id} className="masonry-item" onClick={() => setOpenIndex(i)}>
              <Photo src={p.url} alt={p.title} />
              <span className="masonry-caption">
                <strong>{p.title}</strong>
                {categories.find((c) => c.id === p.category)?.name} · {styles.find((s) => s.id === p.style)?.name}
              </span>
            </button>
          ))}
        </div>
      )}

      {current && (
        <div className="lightbox" onClick={() => setOpenIndex(null)} role="dialog" aria-modal="true" aria-label={current.title}>
          <button className="lightbox-close" aria-label="Close">×</button>
          {shown.length > 1 && (
            <>
              <button className="lightbox-nav prev" aria-label="Previous" onClick={(e) => { e.stopPropagation(); setOpenIndex((openIndex - 1 + shown.length) % shown.length); }}>‹</button>
              <button className="lightbox-nav next" aria-label="Next" onClick={(e) => { e.stopPropagation(); setOpenIndex((openIndex + 1) % shown.length); }}>›</button>
            </>
          )}
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <Photo src={current.url} alt={current.title} />
            <div className="lightbox-info">
              <p className="eyebrow">{categories.find((c) => c.id === current.category)?.name}</p>
              <h2>{current.title}</h2>
              <p>{current.description}</p>
              {(() => {
                const s = styles.find((x) => x.id === current.style);
                return (
                  <dl className="spec">
                    <dt>Style</dt><dd><Link href={`/styles#${s.id}`}>{s.name}</Link></dd>
                    <dt>Lens</dt><dd>{s.lens}</dd>
                    <dt>Lighting</dt><dd>{s.lighting}</dd>
                  </dl>
                );
              })()}
              <Link href={`/book?category=${current.category}`} className="btn btn-accent">Book a session like this</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GalleryPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Gallery />
    </Suspense>
  );
}
