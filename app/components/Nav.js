"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";

const LINKS = [
  ["/gallery", "Gallery"],
  ["/styles", "Styles"],
  ["/quiz", "Style Quiz"],
  ["/expect", "What to Expect"],
  ["/equipment", "Equipment"],
];

export default function Nav() {
  const { user, signOut } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const active = (href) => (pathname === href || pathname.startsWith(href + "/") ? "active" : "");

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden>◎</span> Optics Studios
        </Link>
        <button className="nav-toggle" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          ☰
        </button>
        <nav className={`nav-links ${open ? "open" : ""}`}>
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={active(href)}>
              {label}
            </Link>
          ))}
          {user?.role === "admin" && (
            <Link href="/admin" className={active("/admin")}>
              Admin
            </Link>
          )}
          {user && user.role !== "admin" && (
            <Link href="/portal" className={active("/portal")}>
              My Account
            </Link>
          )}
          {user ? (
            <button
              className="link-btn"
              onClick={() => {
                signOut();
                router.push("/");
              }}
            >
              Log out
            </button>
          ) : (
            <Link href="/login" className={active("/login")}>
              Log in
            </Link>
          )}
          <Link href="/book" className="btn btn-sm">
            Book a session
          </Link>
        </nav>
      </div>
    </header>
  );
}
