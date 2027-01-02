"use client";

import { useId, useState, type FormEvent } from "react";
import { COMMUNITY_OFFLINE } from "@/lib/supabase";
import { explain, useCommunity } from "./useCommunity";

export function OfflineNotice({ what }: { what: string }) {
  return (
    <div className="notice" role="note">
      <h3>{what} is not available yet</h3>
      <p style={{ margin: 0 }}>{COMMUNITY_OFFLINE}</p>
    </div>
  );
}

/** Sign in by emailed link, then pick a handle. Renders nothing when the community is offline. */
export function AccountPanel() {
  const { db, session, profile, ready, reloadProfile } = useCommunity();
  const id = useId();
  const [email, setEmail] = useState("");
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!db) return <OfflineNotice what="Signing in" />;
  if (!ready) return <p className="muted">Checking your sign-in…</p>;

  async function sendLink(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await db!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } });
    setBusy(false);
    setMessage(error ? "The link could not be sent. Check the address and try again." : "Check your email for a sign-in link.");
  }

  async function createProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await db!.from("profiles").insert({ id: session!.user.id, handle, display_name: name });
    setBusy(false);
    setMessage(error ? (explain(error) ?? null) : null);
    if (!error) await reloadProfile();
  }

  if (!session) {
    return (
      <form className="panel form-grid" onSubmit={sendLink}>
        <h3>Sign in to post</h3>
        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input id={`${id}-email`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          We email you a sign-in link. Your email is never shown on the site.
        </p>
        <button className="button primary" disabled={busy}>
          Send sign-in link
        </button>
        {message ? <p role="status">{message}</p> : null}
      </form>
    );
  }

  if (!profile) {
    return (
      <form className="panel form-grid" onSubmit={createProfile}>
        <h3>Choose a handle</h3>
        <div className="field">
          <label htmlFor={`${id}-handle`}>Handle (3–24 characters: a–z, 0–9, _)</label>
          <input id={`${id}-handle`} required pattern="[a-z0-9_]{3,24}" value={handle} onChange={(e) => setHandle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-name`}>Display name</label>
          <input id={`${id}-name`} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="button primary" disabled={busy}>
          Save
        </button>
        {message ? <p role="alert">{message}</p> : null}
      </form>
    );
  }

  return (
    <p className="post-meta">
      Signed in as {profile.display_name} (@{profile.handle}).{" "}
      <button type="button" className="button" onClick={() => db.auth.signOut()}>
        Sign out
      </button>
    </p>
  );
}
