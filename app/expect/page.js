import Link from "next/link";
import { sessionTypes } from "@/lib/seed";
import { Photo } from "../components/ui";

export const metadata = { title: "What to Expect — Optics Studios" };

export default function ExpectPage() {
  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Before you book</p>
        <h1>What to expect</h1>
        <p>How each kind of session runs, what to wear, when to use the dressing room and how fast you'll get your photos.</p>
      </div>
      <div className="chips" style={{ marginBottom: 32 }}>
        {sessionTypes.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="chip" style={{ textDecoration: "none" }}>{s.name}</a>
        ))}
      </div>

      {sessionTypes.map((s) => (
        <section key={s.id} id={s.id} className="card" style={{ marginBottom: 28, scrollMarginTop: 90 }}>
          <div className="grid grid-2" style={{ alignItems: "start" }}>
            <div>
              <h2>{s.name}</h2>
              <h3 className="section-title" style={{ marginTop: 8 }}>Timeline</h3>
              <ol className="timeline">{s.timeline.map((t) => <li key={t}>{t}</li>)}</ol>
            </div>
            <div>
              <div style={{ aspectRatio: "3/2", borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
                <Photo src={s.photo} alt={s.name} />
              </div>
              <dl className="kv">
                <dt>Outfit tips</dt><dd>{s.outfits}</dd>
                <dt>Dressing room</dt><dd>{s.dressingRoom}</dd>
                <dt>Turnaround</dt><dd><strong>{s.turnaround}</strong></dd>
              </dl>
            </div>
          </div>
        </section>
      ))}

      <div className="card" style={{ textAlign: "center" }}>
        <h2>Ready when you are</h2>
        <p className="muted">Pick a package, add what you need and choose an open time.</p>
        <Link href="/book" className="btn btn-accent">Book a session</Link>
      </div>
    </div>
  );
}
