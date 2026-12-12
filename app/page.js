import Link from "next/link";
import { styles, packages, photos } from "@/lib/seed";
import { Photo } from "./components/ui";

const rows = [
  ["Explains photography styles", false, false, false],
  ["Shows equipment used in sessions", false, false, false],
  ["Equipment rental / borrowing", false, false, false],
  ["Build-your-own package, live price", false, false, false],
  ["Direct booking (no third-party tool)", true, false, false],
  ["Private client galleries", true, false, true],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-bg">
          <Photo src="https://picsum.photos/seed/optics-hero/1800/1100" alt="" />
        </div>
        <div className="hero-content">
          <p className="eyebrow">Optics Studios · Photography</p>
          <h1>Find your style. Build your session. Book it in minutes.</h1>
          <p>
            See exactly how we shoot, the gear behind every image and what your day will look like, then book
            directly with live availability. No third-party scheduling, no guessing.
          </p>
          <div className="row" style={{ marginTop: 20 }}>
            <Link href="/quiz" className="btn btn-accent">Take the style quiz</Link>
            <Link href="/gallery" className="btn btn-ghost">Browse the gallery</Link>
          </div>
        </div>
      </section>

      <div className="container">
        <section style={{ marginBottom: 56 }}>
          <p className="eyebrow">How it works</p>
          <h2>From "is this the right photographer?" to booked</h2>
          <div className="grid grid-4 steps" style={{ marginTop: 20 }}>
            {[
              ["Find your style", "A 4-question quiz matches you with a style, a package and real sample photos.", "/quiz"],
              ["Browse the work", "Filter the portfolio by event and by style to see what fits.", "/gallery"],
              ["Build your package", "Pick add-ons like the dressing room and rent gear, with the price updating live.", "/book"],
              ["Book & relax", "Choose an open time on the live calendar and track your booking in your account.", "/book"],
            ].map(([t, d, href]) => (
              <Link key={t} href={href} className="card step-card" style={{ textDecoration: "none" }}>
                <h3>{t}</h3>
                <p className="muted small" style={{ margin: 0 }}>{d}</p>
              </Link>
            ))}
          </div>
        </section>

        <section style={{ marginBottom: 56 }}>
          <div className="spread">
            <div>
              <p className="eyebrow">Style guide</p>
              <h2>Four ways we shoot</h2>
            </div>
            <Link href="/styles" className="btn btn-ghost btn-sm">See the full style guide →</Link>
          </div>
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            {styles.map((s) => (
              <Link key={s.id} href={`/styles#${s.id}`} className="card" style={{ padding: 0, overflow: "hidden", textDecoration: "none" }}>
                <div style={{ aspectRatio: "4/3" }}><Photo src={s.photo} alt={s.name} /></div>
                <div style={{ padding: 16 }}>
                  <h3>{s.name}</h3>
                  <p className="muted small" style={{ margin: 0 }}>{s.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section style={{ marginBottom: 56 }}>
          <p className="eyebrow">Packages</p>
          <h2>Start with a package, make it yours</h2>
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            {packages.map((p) => (
              <div key={p.id} className="card">
                <h3>{p.name}</h3>
                <p style={{ fontSize: "1.6rem", fontFamily: "var(--serif)", fontWeight: 700, margin: "4px 0 8px" }}>${p.price}</p>
                <p className="muted small">{p.description}</p>
                <Link href={`/book?package=${p.id}`} className="btn btn-ghost btn-sm">Customize →</Link>
              </div>
            ))}
          </div>
        </section>

        <section style={{ marginBottom: 56 }}>
          <p className="eyebrow">Why Optics Studios</p>
          <h2>Everything in one place</h2>
          <p className="muted" style={{ maxWidth: 640 }}>
            Portfolio sites show the photos. We also show you how and why, so you can tell if we're the right fit
            before you book.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table className="compare">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th className="us">Optics Studios</th>
                  <th>Pixieset</th>
                  <th>Squarespace</th>
                  <th>SmugMug</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([f, ...others]) => (
                  <tr key={f}>
                    <td>{f}</td>
                    <td className="us yes">✓</td>
                    {others.map((v, i) => (
                      <td key={i} className={v ? "yes" : "no"}>{v ? "✓" : "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <div className="spread">
            <div>
              <p className="eyebrow">Recent work</p>
              <h2>From the portfolio</h2>
            </div>
            <Link href="/gallery" className="btn btn-ghost btn-sm">Open the gallery →</Link>
          </div>
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            {photos.slice(0, 8).map((p) => (
              <Link key={p.id} href={`/gallery?category=${p.category}`} style={{ aspectRatio: "1", borderRadius: 12, overflow: "hidden" }}>
                <Photo src={p.url} alt={p.title} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
