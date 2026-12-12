"use client";

// Data store backed by Supabase. Loads the public catalog and availability for
// everyone, plus bookings and galleries for a logged-in user (Row Level
// Security limits customers to their own rows; admins see everything).
// Pages read `db` and call the actions below.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, GALLERY_BUCKET } from "./supabase";

const StoreContext = createContext(null);

const toBooking = (r) => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  category: r.category_id || "",
  packageId: r.package_id,
  date: r.session_date,
  time: (r.session_time || "").slice(0, 5),
  addons: r.addons ?? (r.booking_addons || []).map((a) => a.addon_id),
  equipment: r.equipment ?? (r.booking_equipment || []).map((e) => ({ id: e.equipment_id, qty: e.qty })),
  notes: r.notes || "",
  moodboard: r.moodboard || [],
  status: r.status,
  depositPaid: r.deposit_paid,
  total: r.total,
  createdAt: r.created_at,
});

const toUser = (p) => p && { id: p.id, name: p.full_name || p.email, email: p.email, phone: p.phone || "", role: p.role };

const isUrl = (path) => /^https?:\/\//.test(path);

const message = (error, fallback = "Something went wrong. Please try again.") =>
  error?.message?.replace(/^.*?ERROR:\s*/, "") || fallback;

export function StoreProvider({ children }) {
  const [pub, setPub] = useState(null);
  const [priv, setPriv] = useState({ bookings: [], galleries: [], users: [] });
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const signed = useRef(new Map()); // storage path -> { url, download, expires }
  const userRef = useRef(null);

  // Public data: catalog, closed dates, taken times.
  const loadPublic = useCallback(async () => {
    const [cats, photos, pkgs, adds, equip, blocked, avail] = await Promise.all([
      supabase.from("categories").select("*"),
      supabase.from("photos").select("*").order("created_at"),
      supabase.from("packages").select("*").order("price"),
      supabase.from("addons").select("*").order("price"),
      supabase.from("equipment").select("*").order("type").order("price", { ascending: false }),
      supabase.from("blocked_dates").select("*").order("date"),
      supabase.from("availability").select("*"),
    ]);
    const failed = [cats, photos, pkgs, adds, equip, blocked, avail].find((r) => r.error);
    if (failed) {
      setLoadError(message(failed.error, "Could not reach the database."));
      return;
    }
    setLoadError("");
    setPub({
      categories: cats.data,
      photos: photos.data.map((p) => ({
        id: p.id,
        category: p.category_id,
        style: p.style,
        title: p.title,
        description: p.description,
        url: p.storage_path,
      })),
      packages: pkgs.data,
      addons: adds.data,
      equipment: equip.data,
      blockedDates: blocked.data,
      taken: avail.data.map((t, i) => ({
        id: `taken-${i}`,
        date: t.session_date,
        time: t.session_time,
        packageId: t.package_id,
        addons: t.extra_hour ? ["extra-hour"] : [],
        equipment: t.equipment || [],
        status: "Confirmed",
      })),
    });
  }, []);

  // Signed links for private gallery photos, reused while still valid.
  const signUrls = useCallback(async (paths) => {
    const now = Date.now();
    const need = paths.filter((p) => !isUrl(p) && !(signed.current.get(p)?.expires > now + 60_000));
    if (need.length) {
      const [view, dl] = await Promise.all([
        supabase.storage.from(GALLERY_BUCKET).createSignedUrls(need, 3600),
        supabase.storage.from(GALLERY_BUCKET).createSignedUrls(need, 3600, { download: true }),
      ]);
      (view.data || []).forEach((v, i) => {
        if (v.signedUrl)
          signed.current.set(need[i], { url: v.signedUrl, download: dl.data?.[i]?.signedUrl || v.signedUrl, expires: now + 3600_000 });
      });
    }
    return (path) => (isUrl(path) ? { url: path, download: path } : signed.current.get(path) || { url: "", download: "" });
  }, []);

  // Private data: the user's bookings and galleries (everything for admins).
  const loadPrivate = useCallback(
    async (u = userRef.current) => {
      if (!u) {
        setPriv({ bookings: [], galleries: [], users: [] });
        return;
      }
      const [bk, gal, users] = await Promise.all([
        supabase
          .from("bookings")
          .select("*, booking_addons(addon_id), booking_equipment(equipment_id, qty)")
          .order("session_date")
          .order("session_time"),
        supabase.from("client_galleries").select("*, gallery_photos(*), bookings(session_date)").order("created_at"),
        u.role === "admin" ? supabase.from("profiles").select("*").order("full_name") : Promise.resolve({ data: [] }),
      ]);
      const galleries = gal.data || [];
      const lookup = await signUrls(galleries.flatMap((g) => g.gallery_photos.map((p) => p.storage_path)));
      setPriv({
        bookings: (bk.data || []).map(toBooking),
        galleries: galleries.map((g) => ({
          id: g.id,
          userId: g.user_id,
          bookingId: g.booking_id,
          title: g.title,
          date: g.bookings?.session_date || g.created_at.slice(0, 10),
          photos: [...g.gallery_photos]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((p) => ({ id: p.id, path: p.storage_path, favorite: p.favorite, ...lookup(p.storage_path) })),
        })),
        users: (users.data || []).map(toUser),
      });
    },
    [signUrls]
  );

  const loadProfile = useCallback(async (session) => {
    if (!session) return null;
    const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).single();
    return toUser(data) || { id: session.user.id, name: session.user.email, email: session.user.email, phone: "", role: "customer" };
  }, []);

  useEffect(() => {
    loadPublic();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Runs outside the auth callback to avoid a Supabase deadlock.
      setTimeout(async () => {
        if (event === "TOKEN_REFRESHED") return;
        const u = await loadProfile(session);
        userRef.current = u;
        setUser(u);
        await loadPrivate(u);
        setAuthReady(true);
      }, 0);
    });
    // Pick up bookings made by other people while the page is open.
    const onFocus = () => loadPublic();
    window.addEventListener("focus", onFocus);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
    };
  }, [loadPublic, loadPrivate, loadProfile]);

  const refresh = useCallback(() => Promise.all([loadPublic(), loadPrivate()]), [loadPublic, loadPrivate]);

  const actions = useMemo(
    () => ({
      refresh,
      refreshAvailability: loadPublic,

      // auth
      async signIn(email, password) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return { error: error.message === "Invalid login credentials" ? "Email or password is incorrect." : message(error) };
        const u = await loadProfile(data.session);
        userRef.current = u;
        setUser(u);
        await loadPrivate(u);
        return { user: u };
      },
      async signUp({ name, email, phone, password }) {
        if (!name?.trim()) return { error: "Enter your name." };
        if (!/^\S+@\S+\.\S+$/.test(email || "")) return { error: "Enter a valid email address." };
        if ((password || "").length < 6) return { error: "Password must be at least 6 characters." };
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim(), phone: phone?.trim() || "" } },
        });
        if (error) return { error: /registered/i.test(error.message) ? "An account with that email already exists. Log in instead." : message(error) };
        if (!data.session) return { error: "Account created. Check your email to confirm it, then log in." };
        const u = await loadProfile(data.session);
        userRef.current = u;
        setUser(u);
        await loadPrivate(u);
        return { user: u };
      },
      async signOut() {
        await supabase.auth.signOut();
        userRef.current = null;
        setUser(null);
        setPriv({ bookings: [], galleries: [], users: [] });
      },

      // bookings
      async createBooking(draft) {
        const { data, error } = await supabase.rpc("create_booking", {
          p: {
            packageId: draft.packageId,
            category: draft.category,
            date: draft.date,
            time: draft.time,
            addons: draft.addons,
            equipment: draft.equipment.filter((e) => e.qty > 0),
            name: draft.name,
            email: draft.email,
            phone: draft.phone,
            notes: draft.notes,
            moodboard: draft.moodboard,
          },
        });
        await loadPublic();
        if (error) return { error: [message(error)] };
        await loadPrivate();
        return { booking: { id: data } };
      },
      async getBooking(id) {
        if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
        const { data } = await supabase.rpc("get_booking", { p_id: id });
        return data ? toBooking(data) : null;
      },
      async setBookingStatus(id, status) {
        const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
        await refresh();
        return error ? { error: message(error) } : { ok: true };
      },
      async cancelBooking(id) {
        const { error } = await supabase.rpc("cancel_my_booking", { p_id: id });
        await refresh();
        return error ? { error: message(error) } : { ok: true };
      },
      async payDeposit(id) {
        const { error } = await supabase.rpc("pay_deposit", { p_id: id });
        await loadPrivate();
        return error ? { error: message(error) } : { ok: true };
      },

      // closed dates
      async blockDate(date, reason) {
        if (!date) return { error: "Pick a date." };
        await loadPublic();
        const { data: current } = await supabase.from("availability").select("session_date").eq("session_date", date);
        if (current?.length)
          return { error: `There ${current.length === 1 ? "is 1 booking" : `are ${current.length} bookings`} on that date. Cancel or move them first.` };
        const { error } = await supabase.from("blocked_dates").insert({ date, reason: reason?.trim() || "Unavailable" });
        await loadPublic();
        if (error) return { error: error.code === "23505" ? "That date is already blocked." : message(error) };
        return { ok: true };
      },
      async unblockDate(date) {
        const { error } = await supabase.from("blocked_dates").delete().eq("date", date);
        await loadPublic();
        return error ? { error: message(error) } : { ok: true };
      },

      // catalog (packages, addons, equipment)
      async updateItem(table, id, changes) {
        const { error } = await supabase.from(table).update(changes).eq("id", id);
        await loadPublic();
        return error ? { error: message(error) } : { ok: true };
      },

      // galleries
      async createGallery({ userId, bookingId, title }) {
        if (!userId) return { error: "Choose a client." };
        if (!title?.trim()) return { error: "Give the gallery a title." };
        const { data, error } = await supabase
          .from("client_galleries")
          .insert({ user_id: userId, booking_id: bookingId || null, title: title.trim() })
          .select("id")
          .single();
        if (error) return { error: message(error) };
        await loadPrivate();
        return { id: data.id };
      },
      async addGalleryPhotos(galleryId, blobs) {
        const paths = [];
        for (const blob of blobs) {
          const path = `${galleryId}/${crypto.randomUUID()}.webp`;
          const { error } = await supabase.storage.from(GALLERY_BUCKET).upload(path, blob, { contentType: "image/webp" });
          if (error) return { error: message(error, "Upload failed.") };
          paths.push(path);
        }
        const { error } = await supabase
          .from("gallery_photos")
          .insert(paths.map((storage_path) => ({ gallery_id: galleryId, storage_path })));
        await loadPrivate();
        return error ? { error: message(error) } : { ok: true };
      },
      async removeGalleryPhoto(galleryId, photoId) {
        const photo = priv.galleries.find((g) => g.id === galleryId)?.photos.find((p) => p.id === photoId);
        const { error } = await supabase.from("gallery_photos").delete().eq("id", photoId);
        if (!error && photo && !isUrl(photo.path)) await supabase.storage.from(GALLERY_BUCKET).remove([photo.path]);
        await loadPrivate();
        return error ? { error: message(error) } : { ok: true };
      },
      async toggleFavorite(galleryId, photoId) {
        const photo = priv.galleries.find((g) => g.id === galleryId)?.photos.find((p) => p.id === photoId);
        if (!photo) return;
        const favorite = !photo.favorite;
        // update the screen right away, then save
        setPriv((s) => ({
          ...s,
          galleries: s.galleries.map((g) =>
            g.id !== galleryId ? g : { ...g, photos: g.photos.map((p) => (p.id === photoId ? { ...p, favorite } : p)) }
          ),
        }));
        const { error } = await supabase.from("gallery_photos").update({ favorite }).eq("id", photoId);
        if (error) await loadPrivate();
      },
    }),
    [refresh, loadPublic, loadPrivate, loadProfile, priv.galleries]
  );

  const db = pub && { ...pub, ...priv };
  return (
    <StoreContext.Provider value={{ db, user, ready: !!pub && authReady, loadError, ...actions }}>
      {loadError && (
        <div className="alert alert-error" role="alert" style={{ margin: 0, borderRadius: 0, textAlign: "center" }}>
          Can't load studio data right now ({loadError}).{" "}
          <button className="link-btn" onClick={() => loadPublic()}>Try again</button>
        </div>
      )}
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
