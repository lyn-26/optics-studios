import Link from "next/link";

export default function Footer() {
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
          <Link href="/expect">What to Expect</Link>
          <Link href="/book">Book</Link>
        </div>
      </div>
      <p className="made-for">Made for MIS325</p>
    </footer>
  );
}
