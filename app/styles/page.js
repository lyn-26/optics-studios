import Link from "next/link";
import { photos, styles } from "@/lib/seed";
import { Photo } from "../components/ui";

export const metadata = { title: "Style Guide — Optics Studios" };

export default function StylesPage() {
  return (
    <div className="container">
      <div className="page-head">
        <p className="eyebrow">Style guide</p>
        <h1>How we shoot, and the gear behind it</h1>
        <p>
          Every photographer has a look. Here's ours, broken into four styles with the lenses and lighting that create
          them, so you know what you're getting before you book. Not sure which is you?{" "}
          <Link href="/quiz">Take the 1-minute quiz</Link>.
        </p>
      </div>

      {styles.map((s) => (
        <section key={s.id} id={s.id} className="style-row">
          <div className="style-media">
            <Photo src={s.photo} alt={s.name} />
          </div>
          <div>
            <p className="eyebrow">{s.tagline}</p>
            <h2>{s.name}</h2>
            <p>{s.description}</p>
            <dl className="spec">
              <dt>Lens</dt><dd>{s.lens}</dd>
              <dt>Lighting</dt><dd>{s.lighting}</dd>
              <dt>Best for</dt><dd>{s.bestFor.join(", ")}</dd>
            </dl>
            <div className="thumbs">
              {photos.filter((p) => p.style === s.id).slice(0, 4).map((p) => (
                <Photo key={p.id} src={p.url} alt={p.title} />
              ))}
            </div>
            <div className="row" style={{ marginTop: 16 }}>
              <Link href={`/gallery?style=${s.id}`} className="btn btn-ghost btn-sm">See all {s.name} work</Link>
              <Link href="/book" className="btn btn-sm">Book this style</Link>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
