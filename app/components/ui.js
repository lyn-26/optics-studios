"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";

export function Loading({ label = "Loading…" }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden /> {label}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function Errors({ errors }) {
  if (!errors || (Array.isArray(errors) && !errors.length)) return null;
  const list = Array.isArray(errors) ? errors : [errors];
  return (
    <div className="alert alert-error" role="alert">
      {list.length === 1 ? list[0] : <ul>{list.map((e) => <li key={e}>{e}</li>)}</ul>}
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}

export function Photo({ src, alt, className = "", ...rest }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={`photo ${className}`} {...rest} />;
}

// Wraps a page that needs a logged-in user (optionally with a role).
export function RequireUser({ role, children }) {
  const { ready, user } = useStore();
  if (!ready) return <Loading />;
  if (!user)
    return (
      <div className="container narrow">
        <Empty title="Please log in" action={<Link className="btn" href="/login">Log in</Link>}>
          You need an account to see this page.
        </Empty>
      </div>
    );
  if (role && user.role !== role)
    return (
      <div className="container narrow">
        <Empty title="Not allowed" action={<Link className="btn" href="/">Go home</Link>}>
          This page is only for the studio team.
        </Empty>
      </div>
    );
  return children;
}
