"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { OfflineNotice } from "./AccountPanel";
import { authorName, explain, loadProfiles, useCommunity, when, type Profile } from "./useCommunity";

type Thread = {
  id: string;
  user_id: string;
  scene_title: string;
  timestamp_hint: string | null;
  body: string;
  has_spoilers: boolean;
  created_at: string;
};

type Reply = { id: string; discussion_id: string; user_id: string; body: string; created_at: string };

function ThreadCard({ thread, replies, profiles }: { thread: Thread; replies: Reply[]; profiles: Map<string, Profile> }) {
  const { db, session, profile } = useCommunity();
  const id = useId();
  // Spoiler threads start closed. Nothing inside is rendered until the reader opens it.
  const [open, setOpen] = useState(!thread.has_spoilers);
  const [error, setError] = useState<string | null>(null);

  async function reply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body"));
    const { error: err } = await db!.from("scene_replies").insert({ discussion_id: thread.id, user_id: session!.user.id, body });
    setError(explain(err));
    if (!err) {
      form.reset();
      window.dispatchEvent(new Event("talkies:threads-changed"));
    }
  }

  return (
    <article className="panel">
      <h3 style={{ fontFamily: "var(--font-ui)" }}>{thread.scene_title}</h3>
      <p className="post-meta">
        {authorName(profiles, thread.user_id)} · {when(thread.created_at)}
        {thread.timestamp_hint ? ` · around ${thread.timestamp_hint}` : ""}
        {thread.has_spoilers ? " · spoilers" : ""}
      </p>
      {!open ? (
        <div className="spoiler">
          <p>This thread talks about what happens in the scene.</p>
          <button type="button" className="button" onClick={() => setOpen(true)} aria-expanded={false}>
            Show the thread and {replies.length} {replies.length === 1 ? "reply" : "replies"}
          </button>
        </div>
      ) : (
        <>
          <p>{thread.body}</p>
          {replies.length ? (
            <ul className="reply-list">
              {replies.map((r) => (
                <li key={r.id}>
                  <p style={{ margin: 0 }}>{r.body}</p>
                  <span className="post-meta">
                    {authorName(profiles, r.user_id)} · {when(r.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {session && profile ? (
            <form className="form-grid" onSubmit={reply} style={{ marginTop: "0.75rem" }}>
              <div className="field">
                <label htmlFor={`${id}-reply`}>Reply</label>
                <textarea id={`${id}-reply`} name="body" required minLength={2} maxLength={2000} />
              </div>
              <button className="button">Post reply</button>
              {error ? <p role="alert">{error}</p> : null}
            </form>
          ) : null}
        </>
      )}
    </article>
  );
}

export function SceneThreads({ titleId }: { titleId: string }) {
  const { db, session, profile } = useCommunity();
  const id = useId();
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    const { data, error: err } = await db
      .from("scene_discussions")
      .select("id, user_id, scene_title, timestamp_hint, body, has_spoilers, created_at")
      .eq("title_id", titleId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (err) return setError("Threads could not be loaded.");
    const rows = (data ?? []) as Thread[];
    const ids = rows.map((t) => t.id);
    const { data: replyRows } = ids.length
      ? await db.from("scene_replies").select("id, discussion_id, user_id, body, created_at").in("discussion_id", ids).order("created_at")
      : { data: [] };
    const all = (replyRows ?? []) as Reply[];
    setThreads(rows);
    setReplies(all);
    setProfiles(await loadProfiles(db, [...rows.map((t) => t.user_id), ...all.map((r) => r.user_id)]));
  }, [db, titleId]);

  useEffect(() => {
    // The list comes from the database after the page loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const again = () => void load();
    window.addEventListener("talkies:threads-changed", again);
    return () => window.removeEventListener("talkies:threads-changed", again);
  }, [load]);

  async function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get("website")) return;
    const { error: err } = await db!.from("scene_discussions").insert({
      user_id: session!.user.id,
      title_id: titleId,
      scene_title: String(f.get("scene_title")),
      timestamp_hint: String(f.get("timestamp_hint") || "") || null,
      body: String(f.get("body")),
      has_spoilers: f.get("has_spoilers") === "on",
    });
    setError(explain(err));
    if (!err) {
      form.reset();
      await load();
    }
  }

  if (!db) return <OfflineNotice what="Scene threads" />;

  return (
    <div className="form-grid">
      {threads === null ? <p className="muted">Loading threads…</p> : null}
      {threads?.length === 0 ? <p className="muted">No scene threads yet.</p> : null}
      {threads?.map((t) => (
        <ThreadCard key={t.id} thread={t} replies={replies.filter((r) => r.discussion_id === t.id)} profiles={profiles} />
      ))}
      {session && profile ? (
        <form className="panel form-grid" onSubmit={start}>
          <h3>Start a scene thread</h3>
          <div className="filter-row">
            <div className="field">
              <label htmlFor={`${id}-scene`}>Scene</label>
              <input id={`${id}-scene`} name="scene_title" required minLength={3} maxLength={120} />
            </div>
            <div className="field">
              <label htmlFor={`${id}-hint`}>Roughly when (optional, e.g. “second half”)</label>
              <input id={`${id}-hint`} name="timestamp_hint" maxLength={40} />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-body`}>What do you want to talk about?</label>
            <textarea id={`${id}-body`} name="body" required minLength={10} maxLength={4000} />
          </div>
          <label className="check">
            <input type="checkbox" name="has_spoilers" defaultChecked /> This thread has spoilers
          </label>
          <div className="hp" aria-hidden="true">
            <label htmlFor={`${id}-web`}>Leave this empty</label>
            <input id={`${id}-web`} name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <button className="button primary">Post thread</button>
          {error ? <p role="alert">{error}</p> : null}
        </form>
      ) : null}
    </div>
  );
}
