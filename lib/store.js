"use client";

// Test-version data store. Keeps every "table" in the browser's
// localStorage so the whole app works without a backend. Each action below
// maps to one Supabase query in the real version.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildSeed } from "./seed";
import { validateBooking, priceQuote } from "./logic";

const KEY = "optics-db-v1";
const SESSION_KEY = "optics-session";

const StoreContext = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return buildSeed();
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(null);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    setDb(load());
    setUserId(localStorage.getItem(SESSION_KEY));
    // keep tabs in sync (useful for showing a double-booking attempt)
    const onStorage = (e) => {
      if (e.key === KEY && e.newValue) setDb(JSON.parse(e.newValue));
      if (e.key === SESSION_KEY) setUserId(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Always re-read the latest saved data before writing, so a booking made in
  // another tab is seen by the availability check.
  const update = useCallback((fn) => {
    let result;
    const current = load();
    const next = structuredClone(current);
    result = fn(next);
    if (result && result.error) {
      setDb(current);
      return result;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return { error: ["Storage is full. Try a smaller image or reset the demo data."] };
    }
    setDb(next);
    return result ?? { ok: true };
  }, []);

  const user = db && userId ? db.users.find((u) => u.id === userId) || null : null;

  const actions = useMemo(
    () => ({
      // auth
      signIn(email, password) {
        const d = load();
        const u = d.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u || u.password !== password) return { error: "Email or password is incorrect." };
        localStorage.setItem(SESSION_KEY, u.id);
        setUserId(u.id);
        return { user: u };
      },
      signUp({ name, email, phone, password }) {
        if (!name?.trim()) return { error: "Enter your name." };
        if (!/^\S+@\S+\.\S+$/.test(email || "")) return { error: "Enter a valid email address." };
        if ((password || "").length < 6) return { error: "Password must be at least 6 characters." };
        let created;
        const r = update((d) => {
          if (d.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase()))
            return { error: "An account with that email already exists. Log in instead." };
          created = {
            id: "u-" + Date.now().toString(36),
            name: name.trim(),
            email: email.trim(),
            phone: phone?.trim() || "",
            password,
            role: "customer",
          };
          d.users.push(created);
          // link earlier bookings made with this email
          d.bookings.forEach((b) => {
            if (!b.userId && b.email.toLowerCase() === created.email.toLowerCase()) b.userId = created.id;
          });
        });
        if (r.error) return r;
        localStorage.setItem(SESSION_KEY, created.id);
        setUserId(created.id);
        return { user: created };
      },
      signOut() {
        localStorage.removeItem(SESSION_KEY);
        setUserId(null);
      },

      // bookings
      createBooking(draft, currentUserId) {
        let booking;
        const r = update((d) => {
          const errors = validateBooking(d, draft);
          if (errors.length) return { error: errors };
          const { total } = priceQuote(d, draft);
          booking = {
            id: "b" + (1000 + d.bookings.length + 1) + Math.random().toString(36).slice(2, 5),
            userId: currentUserId || null,
            name: draft.name.trim(),
            email: draft.email.trim(),
            phone: draft.phone.trim(),
            category: draft.category || "",
            packageId: draft.packageId,
            date: draft.date,
            time: draft.time,
            addons: draft.addons || [],
            equipment: (draft.equipment || []).filter((e) => e.qty > 0),
            notes: draft.notes || "",
            moodboard: draft.moodboard || [],
            status: "Pending",
            depositPaid: false,
            total,
            createdAt: new Date().toISOString(),
          };
          d.bookings.push(booking);
        });
        return r.error ? r : { booking };
      },
      setBookingStatus(id, status) {
        return update((d) => {
          const b = d.bookings.find((x) => x.id === id);
          if (b) b.status = status;
        });
      },
      payDeposit(id) {
        return update((d) => {
          const b = d.bookings.find((x) => x.id === id);
          if (b) b.depositPaid = true;
        });
      },

      // blocked dates
      blockDate(date, reason) {
        return update((d) => {
          if (!date) return { error: "Pick a date." };
          if (d.blockedDates.some((b) => b.date === date)) return { error: "That date is already blocked." };
          const clash = d.bookings.filter((b) => b.date === date && b.status !== "Cancelled");
          if (clash.length)
            return { error: `There ${clash.length === 1 ? "is 1 booking" : `are ${clash.length} bookings`} on that date. Cancel or move them first.` };
          d.blockedDates.push({ date, reason: reason?.trim() || "Unavailable" });
          d.blockedDates.sort((a, b) => a.date.localeCompare(b.date));
        });
      },
      unblockDate(date) {
        return update((d) => {
          d.blockedDates = d.blockedDates.filter((b) => b.date !== date);
        });
      },

      // catalog
      updateItem(table, id, changes) {
        return update((d) => {
          const row = d[table].find((x) => x.id === id);
          if (row) Object.assign(row, changes);
        });
      },

      // galleries
      addGalleryPhotos(galleryId, urls) {
        return update((d) => {
          const g = d.galleries.find((x) => x.id === galleryId);
          if (!g) return { error: "Gallery not found." };
          urls.forEach((url, i) => g.photos.push({ id: `${galleryId}-${Date.now()}-${i}`, url, favorite: false }));
        });
      },
      createGallery({ userId, bookingId, title, date }) {
        let id;
        const r = update((d) => {
          if (!userId) return { error: "Choose a client." };
          if (!title?.trim()) return { error: "Give the gallery a title." };
          id = "g" + Date.now().toString(36);
          d.galleries.push({ id, userId, bookingId: bookingId || null, title: title.trim(), date, photos: [] });
        });
        return r.error ? r : { id };
      },
      removeGalleryPhoto(galleryId, photoId) {
        return update((d) => {
          const g = d.galleries.find((x) => x.id === galleryId);
          if (g) g.photos = g.photos.filter((p) => p.id !== photoId);
        });
      },
      toggleFavorite(galleryId, photoId) {
        return update((d) => {
          const p = d.galleries.find((x) => x.id === galleryId)?.photos.find((x) => x.id === photoId);
          if (p) p.favorite = !p.favorite;
        });
      },

      resetDemo() {
        localStorage.setItem(KEY, JSON.stringify(buildSeed()));
        setDb(load());
      },
    }),
    [update]
  );

  return <StoreContext.Provider value={{ db, user, ready: !!db, ...actions }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
