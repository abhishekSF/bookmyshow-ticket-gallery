"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { AccountPanel, OfflineNotice } from "./AccountPanel";
import { authorName, explain, loadProfiles, useCommunity, when, type Profile } from "./useCommunity";

type Challenge = {
  id: string;
  metric_name: string;
  metric_value: string;
  source_name: string;
  source_url: string | null;
  notes: string | null;
  submitted_by: string | null;
  created_at: string;
};

const METRICS: Record<string, string> = {
  screen_width_ft: "Screen width (ft)",
  screen_height_ft: "Screen height (ft)",
  projector: "Projector",
  audio: "Sound system",
  screen_type: "Screen type",
};

export function SpecChallenge({ auditoriumId }: { auditoriumId: string }) {
  const { db, session, profile } = useCommunity();
  const id = useId();
  const [metric, setMetric] = useState("screen_width_ft");
  const [open, setOpen] = useState<Challenge[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [message, setMessage] = useState<string | null>(null);
  const isSize = metric === "screen_width_ft" || metric === "screen_height_ft";

  const load = useCallback(async () => {
    if (!db) return;
    const { data } = await db
      .from("spec_claims")
      .select("id, metric_name, metric_value, source_name, source_url, notes, submitted_by, created_at")
      .eq("auditorium_id", auditoriumId)
      .eq("claim_status", "challenged")
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as Challenge[];
    setOpen(rows);
    setProfiles(await loadProfiles(db, rows.flatMap((r) => (r.submitted_by ? [r.submitted_by] : []))));
  }, [db, auditoriumId]);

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
    const { error } = await db!.from("spec_claims").insert({
      auditorium_id: auditoriumId,
      metric_name: metric,
      metric_value: String(f.get("metric_value")),
      source_name: String(f.get("source_name")),
      source_url: String(f.get("source_url")),
      notes: String(f.get("notes") || "") || null,
      submitted_by: session!.user.id,
    });
    setMessage(error ? explain(error) : "Thanks. Your challenge is listed below until it is reviewed.");
    if (!error) {
      form.reset();
      await load();
    }
  }

  if (!db) return <OfflineNotice what="Spec challenges" />;

  return (
    <div className="form-grid">
      {open.length ? (
        <ul className="stub-list" aria-label="Open challenges">
          {open.map((c) => (
            <li key={c.id} className="panel">
              <p style={{ margin: 0 }}>
                <strong>{METRICS[c.metric_name] ?? c.metric_name}:</strong> <span className="metric">{c.metric_value}</span>{" "}
                <span className="chip disputed">Challenged, not verified</span>
              </p>
              <p className="post-meta" style={{ margin: 0 }}>
                {c.source_url ? (
                  <a href={c.source_url} rel="noopener noreferrer nofollow ugc">
                    {c.source_name}
                  </a>
                ) : (
                  c.source_name
                )}{" "}
                · {c.submitted_by ? authorName(profiles, c.submitted_by) : "Talkies"} · {when(c.created_at)}
              </p>
              {c.notes ? <p style={{ margin: "0.4rem 0 0" }}>{c.notes}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No open challenges for this hall.</p>
      )}

      {session && profile ? (
        <form className="panel form-grid" onSubmit={submit}>
          <div className="filter-row">
            <div className="field">
              <label htmlFor={`${id}-metric`}>Which spec?</label>
              <select id={`${id}-metric`} value={metric} onChange={(e) => setMetric(e.target.value)}>
                {Object.entries(METRICS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`${id}-value`}>{isSize ? "Figure in feet" : "What the source says"}</label>
              <input
                id={`${id}-value`}
                name="metric_value"
                required
                maxLength={80}
                inputMode={isSize ? "decimal" : "text"}
                pattern={isSize ? "[0-9]{1,3}(\\.[0-9]{1,2})?" : undefined}
              />
            </div>
          </div>
          <div className="filter-row">
            <div className="field">
              <label htmlFor={`${id}-source`}>Source name</label>
              <input id={`${id}-source`} name="source_name" required minLength={2} maxLength={120} />
            </div>
            <div className="field">
              <label htmlFor={`${id}-url`}>Link to the source</label>
              <input id={`${id}-url`} name="source_url" type="url" required pattern="https?://.*" maxLength={500} />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-notes`}>Notes (optional)</label>
            <textarea id={`${id}-notes`} name="notes" maxLength={600} />
          </div>
          <div className="hp" aria-hidden="true">
            <label htmlFor={`${id}-web`}>Leave this empty</label>
            <input id={`${id}-web`} name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <button className="button primary">Send challenge</button>
          {message ? <p role="status">{message}</p> : null}
        </form>
      ) : (
        <AccountPanel />
      )}
    </div>
  );
}
