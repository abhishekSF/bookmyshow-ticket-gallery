"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { ROW_ZONE_LABEL } from "@/lib/format";
import type { RowZone } from "@/lib/types";
import { AccountPanel, OfflineNotice } from "./AccountPanel";
import { authorName, explain, loadProfiles, useCommunity, when, type Profile } from "./useCommunity";

type Review = {
  id: string;
  user_id: string;
  title_id: string;
  auditorium_id: string | null;
  headline: string;
  body: string;
  picture_notes: string | null;
  sound_notes: string | null;
  recommended_row_zone: RowZone | null;
  has_spoilers: boolean;
  created_at: string;
};

const ZONES = (Object.keys(ROW_ZONE_LABEL) as RowZone[]).filter((z) => z !== "unknown");

function ReviewCard({ review, author, film }: { review: Review; author: string; film?: string }) {
  const [shown, setShown] = useState(!review.has_spoilers);
  return (
    <article className="panel">
      <h3 style={{ fontFamily: "var(--font-ui)" }}>{review.headline}</h3>
      <p className="post-meta">
        {author} · {when(review.created_at)}
        {film ? ` · ${film}` : ""}
      </p>
      {shown ? (
        <>
          <p>{review.body}</p>
          <dl style={{ margin: 0, display: "grid", gap: "0.25rem" }}>
            {review.picture_notes ? (
              <div className="verdict">
                <dt>Picture</dt>
                <dd>{review.picture_notes}</dd>
              </div>
            ) : null}
            {review.sound_notes ? (
              <div className="verdict">
                <dt>Sound</dt>
                <dd>{review.sound_notes}</dd>
              </div>
            ) : null}
            {review.recommended_row_zone ? (
              <div className="verdict">
                <dt>Row zone</dt>
                <dd>{ROW_ZONE_LABEL[review.recommended_row_zone]}</dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : (
        <div className="spoiler">
          <p>This review has spoilers.</p>
          <button type="button" className="button" onClick={() => setShown(true)}>
            Show the review
          </button>
        </div>
      )}
    </article>
  );
}

export function Reviews({ titleId, auditoriumId, filmTitles }: { titleId?: string; auditoriumId?: string; filmTitles?: Record<string, string> }) {
  const { db, session, profile } = useCommunity();
  const id = useId();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    let q = db
      .from("experience_reviews")
      .select("id, user_id, title_id, auditorium_id, headline, body, picture_notes, sound_notes, recommended_row_zone, has_spoilers, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (titleId) q = q.eq("title_id", titleId);
    if (auditoriumId) q = q.eq("auditorium_id", auditoriumId);
    const { data, error: err } = await q;
    if (err) return setError("Reviews could not be loaded.");
    const rows = (data ?? []) as Review[];
    setReviews(rows);
    setProfiles(await loadProfiles(db, rows.map((r) => r.user_id)));
  }, [db, titleId, auditoriumId]);

  useEffect(() => {
    // The list comes from the database after the page loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get("website")) return;
    setBusy(true);
    const { error: err } = await db!.from("experience_reviews").insert({
      user_id: session!.user.id,
      title_id: titleId ?? String(f.get("title_id")),
      auditorium_id: auditoriumId ?? (String(f.get("auditorium_id") || "") || null),
      headline: String(f.get("headline")),
      body: String(f.get("body")),
      picture_notes: String(f.get("picture_notes") || "") || null,
      sound_notes: String(f.get("sound_notes") || "") || null,
      recommended_row_zone: String(f.get("row_zone") || "") || null,
      has_spoilers: f.get("has_spoilers") === "on",
    });
    setBusy(false);
    setError(explain(err));
    if (!err) {
      form.reset();
      await load();
    }
  }

  if (!db) return <OfflineNotice what="Member reviews" />;

  return (
    <div className="form-grid">
      {reviews === null ? <p className="muted">Loading reviews…</p> : null}
      {reviews?.length === 0 ? <p className="muted">No member reviews yet. Be the first.</p> : null}
      {reviews?.map((r) => (
        <ReviewCard key={r.id} review={r} author={authorName(profiles, r.user_id)} film={filmTitles?.[r.title_id]} />
      ))}

      {session && profile && (titleId || filmTitles) ? (
        <form className="panel form-grid" onSubmit={submit} aria-labelledby={`${id}-h`}>
          <h3 id={`${id}-h`}>Write a review</h3>
          {!titleId && filmTitles ? (
            <div className="field">
              <label htmlFor={`${id}-film`}>Film</label>
              <select id={`${id}-film`} name="title_id" required defaultValue="">
                <option value="" disabled>
                  Choose a film
                </option>
                {Object.entries(filmTitles).map(([tid, name]) => (
                  <option key={tid} value={tid}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor={`${id}-headline`}>Headline</label>
            <input id={`${id}-headline`} name="headline" required minLength={3} maxLength={120} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-body`}>Your review</label>
            <textarea id={`${id}-body`} name="body" required minLength={10} maxLength={4000} />
          </div>
          <div className="filter-row">
            <div className="field">
              <label htmlFor={`${id}-pic`}>Picture notes (optional)</label>
              <input id={`${id}-pic`} name="picture_notes" maxLength={400} />
            </div>
            <div className="field">
              <label htmlFor={`${id}-snd`}>Sound notes (optional)</label>
              <input id={`${id}-snd`} name="sound_notes" maxLength={400} />
            </div>
            <div className="field">
              <label htmlFor={`${id}-zone`}>Row zone you would pick (optional)</label>
              <select id={`${id}-zone`} name="row_zone" defaultValue="">
                <option value="">No preference</option>
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {ROW_ZONE_LABEL[z]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" name="has_spoilers" /> This review has spoilers
          </label>
          <div className="hp" aria-hidden="true">
            <label htmlFor={`${id}-web`}>Leave this empty</label>
            <input id={`${id}-web`} name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <button className="button primary" disabled={busy}>
            Post review
          </button>
          {error ? <p role="alert">{error}</p> : null}
        </form>
      ) : (
        <AccountPanel />
      )}
    </div>
  );
}
