"use client";
import { useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, PageHead, Rows, Segmented } from "@/components/gp/ui";

type Friends = { myCode: string; friends: { user_id: string; nickname: string; status: string; incoming: boolean }[] };
type Board = { board: { rank: number; nickname: string; isMe: boolean; points: number; homeworkDone: number; studyMinutes: number }[]; subjects: Record<string, { nickname: string; isMe: boolean; homeworkDone: number }[]> };

export default function FriendsPage() {
  const [days, setDays] = useState<"1" | "7" | "30">("7");
  const friends = useApi<Friends>("/api/friends");
  const board = useApi<Board>(`/api/leaderboard?days=${days}`);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const add = async () => {
    setErr(null);
    try {
      const r = await api<{ status: string }>("/api/friends", { body: { code } });
      setMsg(r.status === "accepted" ? "You're now friends." : "Request sent.");
      setCode("");
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const respond = async (id: string, accept: boolean) => {
    try {
      await api(`/api/friends/${id}`, { body: { accept } });
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const incoming = friends.data?.friends.filter((f) => f.status === "pending" && f.incoming) ?? [];
  const rows = board.data?.board ?? [];
  const max = Math.max(1, ...rows.map((r) => r.points));

  return (
    <>
      <PageHead title="Friends" sub="Friends see only these totals, never your tasks, notes or grades.">
        <Segmented label="Period" value={days} onChange={setDays} options={[{ value: "1", label: "Today" }, { value: "7", label: "Week" }, { value: "30", label: "Month" }]} />
      </PageHead>
      <ErrorNote>{err || board.error}</ErrorNote>
      <div className="gp-grid">
        <section className="gp-tile gp-stack" style={{ gridColumn: "span 8" }}>
          <h2 className="gp-title">Leaderboard</h2>
          {board.loading ? (
            <Rows n={4} />
          ) : rows.length <= 1 ? (
            <p className="gp-dim">Add a friend with their code to compare.</p>
          ) : null}
          {rows.map((r) => (
            <div key={r.rank} className="gp-row" style={{ outline: r.isMe ? "1px solid var(--lav)" : undefined }}>
              <span className="gp-big" style={{ width: 32, fontSize: 22, color: r.rank === 1 ? "var(--orange)" : undefined }}>{r.rank}</span>
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                <b>{r.isMe ? "You" : r.nickname}</b>
                <span style={{ height: 6, borderRadius: 999, background: "var(--bg)" }}>
                  <span style={{ display: "block", height: "100%", width: `${(100 * r.points) / max}%`, borderRadius: 999, background: r.isMe ? "var(--lav)" : "var(--mint)", transition: "width .6s" }} />
                </span>
              </span>
              <span style={{ textAlign: "right", width: 90 }}><b>{r.points}</b><div className="gp-dim" style={{ fontSize: 12 }}>points</div></span>
              <span style={{ textAlign: "right", width: 90 }}><b>{r.homeworkDone}</b><div className="gp-dim" style={{ fontSize: 12 }}>homework</div></span>
              <span style={{ textAlign: "right", width: 90 }}><b>{fmtMin(r.studyMinutes)}</b><div className="gp-dim" style={{ fontSize: 12 }}>studied</div></span>
            </div>
          ))}
        </section>
        <div className="gp-stack" style={{ gridColumn: "span 4", gap: 16 }}>
          <section className="gp-tile gp-solid gp-stack" style={{ background: "var(--pink)", gap: 12 }}>
            <b>Your friend code</b>
            <span className="gp-big" style={{ fontSize: 40, letterSpacing: "0.06em" }}>{friends.data?.myCode ?? "–"}</span>
            <button type="button" className="gp-btn" style={{ background: "var(--ink)", color: "#fff", borderColor: "var(--ink)", alignSelf: "flex-start" }} onClick={() => friends.data && navigator.clipboard.writeText(friends.data.myCode).then(() => setMsg("Code copied."))}>
              Copy code
            </button>
          </section>
          <form className="gp-tile gp-stack" onSubmit={(e) => (e.preventDefault(), add())}>
            <label className="gp-label">
              Add a friend by code
              <input className="gp-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7Q2M9XA" maxLength={12} autoComplete="off" />
            </label>
            <button className="gp-btn gp-primary" disabled={code.length < 6}>Add friend</button>
            {msg && <span role="status" className="gp-dim">{msg}</span>}
          </form>
          {incoming.length > 0 && (
            <section className="gp-tile gp-stack">
              <h2 className="gp-title">Requests</h2>
              {incoming.map((f) => (
                <div key={f.user_id} className="gp-row" style={{ flexWrap: "wrap" }}>
                  <b style={{ flex: 1 }}>{f.nickname}</b>
                  <button type="button" className="gp-btn" style={{ minHeight: 40 }} onClick={() => respond(f.user_id, false)}>Decline</button>
                  <button type="button" className="gp-btn gp-primary" style={{ minHeight: 40 }} onClick={() => respond(f.user_id, true)}>Accept</button>
                </div>
              ))}
            </section>
          )}
          {board.data && Object.keys(board.data.subjects).length > 0 && (
            <section className="gp-tile gp-stack">
              <h2 className="gp-title">Homework by subject</h2>
              {Object.entries(board.data.subjects).map(([subject, people]) => (
                <div key={subject} style={{ fontSize: 14 }}>
                  <b>{subject}</b>
                  <span className="gp-dim"> · {people.map((p) => `${p.isMe ? "You" : p.nickname} ${p.homeworkDone}`).join(" · ")}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
