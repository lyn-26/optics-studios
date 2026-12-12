"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { Errors, Loading } from "../components/ui";

function Login() {
  const { ready, user, signIn, signUp } = useStore();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) return <Loading />;

  const go = (u) => router.push(next || (u.role === "admin" ? "/admin" : "/portal"));

  if (user)
    return (
      <div className="container narrow" style={{ textAlign: "center" }}>
        <h1>You're logged in</h1>
        <p className="muted">Signed in as {user.email}.</p>
        <button className="btn" onClick={() => go(user)}>Continue</button>
      </div>
    );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = mode === "login" ? await signIn(form.email, form.password) : await signUp(form);
    setBusy(false);
    if (r.error) return setError(r.error);
    go(r.user);
  };
  const set = (k) => (e) => {
    setError("");
    setForm({ ...form, [k]: e.target.value });
  };

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <div className="tabs">
        <button className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setError(""); }}>Log in</button>
        <button className={mode === "signup" ? "on" : ""} onClick={() => { setMode("signup"); setError(""); }}>Create account</button>
      </div>
      <h1 style={{ fontSize: "1.8rem" }}>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="muted">See your bookings, view and download your galleries, and book again faster.</p>

      <form onSubmit={submit} noValidate>
        {mode === "signup" && (
          <>
            <label className="field"><span>Full name</span><input className="input" value={form.name} onChange={set("name")} autoComplete="name" /></label>
            <label className="field"><span>Phone <span className="muted">(optional)</span></span><input className="input" value={form.phone} onChange={set("phone")} autoComplete="tel" /></label>
          </>
        )}
        <label className="field"><span>Email</span><input className="input" type="email" value={form.email} onChange={set("email")} autoComplete="email" /></label>
        <label className="field"><span>Password</span><input className="input" type="password" value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        <Errors errors={error} />
        <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Log in" : "Create account"}</button>
      </form>

      <div className="card" style={{ marginTop: 28 }}>
        <p className="eyebrow" style={{ marginBottom: 10 }}>Test accounts</p>
        <div className="test-accounts">
          <button type="button" onClick={() => { setMode("login"); setForm({ ...form, email: "client@optics.test", password: "client123" }); }}>
            <strong>Customer</strong><br />client@optics.test<br />client123
          </button>
          <button type="button" onClick={() => { setMode("login"); setForm({ ...form, email: "admin@optics.test", password: "admin123" }); }}>
            <strong>Studio admin</strong><br />admin@optics.test<br />admin123
          </button>
        </div>
        <p className="muted small" style={{ margin: "10px 0 0" }}>Click one to fill in the form, then press Log in.</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Login />
    </Suspense>
  );
}
