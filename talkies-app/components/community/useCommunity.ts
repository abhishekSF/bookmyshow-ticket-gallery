"use client";

import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Profile = { id: string; handle: string; display_name: string; is_founder_eceo: boolean };

export function useCommunity() {
  const db = supabase();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(!db);

  const loadProfile = useCallback(
    async (s: Session | null) => {
      if (!db || !s) return setProfile(null);
      const { data } = await db.from("profiles").select("id, handle, display_name, is_founder_eceo").eq("id", s.user.id).maybeSingle();
      setProfile((data as Profile | null) ?? null);
    },
    [db],
  );

  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
      void loadProfile(data.session);
    });
    const { data: sub } = db.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      void loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [db, loadProfile]);

  return { db, session, profile, ready, reloadProfile: () => loadProfile(session) };
}

export function authorName(profiles: Map<string, Profile>, id: string): string {
  const p = profiles.get(id);
  return p ? p.display_name : "A member";
}

export async function loadProfiles(db: SupabaseClient, ids: string[]): Promise<Map<string, Profile>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data } = await db.from("profiles").select("id, handle, display_name, is_founder_eceo").in("id", unique);
  return new Map(((data ?? []) as Profile[]).map((p) => [p.id, p]));
}

/** Turns a database refusal into a sentence a member can act on. */
export function explain(error: { code?: string; message: string } | null): string | null {
  if (!error) return null;
  if (error.code === "42501") return "The database refused this. Check that you are signed in and that every field is filled in.";
  if (error.code === "23514") return "One of the fields is not in the allowed form.";
  if (error.code === "23505") return "You already have an open challenge for this hall and spec.";
  if (error.message.includes("Posting limit")) return "You have reached the posting limit for this hour. Try again later.";
  return "That did not save. Try again in a moment.";
}

export function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}
