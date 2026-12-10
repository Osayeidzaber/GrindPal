"use client";
import { AnimatedList } from "@/components/magic/animated-list";
import { AvatarCircles } from "@/components/magic/avatar-circles";
import { CopyButton } from "@/components/cult/copy-button";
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

  const unfriend = async (id: string, name: string, pending: boolean) => {
    if (!confirm(pending ? `Cancel your request to ${name}?` : `Remove ${name} from your friends?`)) return;
    try {
      await api(`/api/friends/${id}`, { method: "DELETE" });
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const incoming = friends.data?.friends.filter((f) => f.status === "pending" && f.incoming) ?? [];
  const mine = friends.data?.friends.filter((f) => f.status === "accepted" || (f.status === "pending" && !f.incoming)) ?? [];
  const rows = board.data?.board ?? [];

  return (
    <>
      <PageHead title="Friends" sub="Friends only see these totals, never your tasks or marks.">
        <Segmented label="Period" value={days} onChange={setDays} options={[{ value: "1", label: "Today" }, { value: "7", label: "Week" }, { value: "30", label: "Month" }]} />
      </PageHead>
      <ErrorNote>{err || board.error}</ErrorNote>
      <div className="gp-grid" style={{ alignItems: "start" }}>
        <div className="gp-stack" style={{ gridColumn: "span 7", gap: 12 }}>
          <div className="gp-sec"><h2>Leaderboard</h2></div>
          {board.loading ? (
            <Rows n={3} h={60} />
          ) : (
            <div className="gp-list">
              {rows.map((r) => (
                <div key={r.rank} style={{ background: r.isMe ? "oklch(0.88 0.08 180 / .06)" : undefined }}>
                  <b style={{ width: 22, color: r.rank === 1 ? "var(--orange)" : "var(--dim)" }}>{r.rank}</b>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <b>{r.isMe ? "You" : r.nickname}</b>
                    <span className="gp-sub">{r.homeworkDone} homework · {fmtMin(r.studyMinutes)}</span>
                  </span>
                  <span style={{ textAlign: "right" }}><b>{r.points}</b><div className="gp-sub">pts</div></span>
                </div>
              ))}
            </div>
          )}
          {!board.loading && rows.length <= 1 && <p className="gp-sub" style={{ padding: "0 4px" }}>Add a friend with their code to compare.</p>}
          {incoming.length > 0 && (
            <>
              <div className="gp-sec"><h2>Requests</h2></div>
              <div className="gp-list">
                {incoming.map((f) => (
                  <div key={f.user_id}>
                    <b style={{ flex: 1 }}>{f.nickname}</b>
                    <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={() => respond(f.user_id, false)}>Decline</button>
                    <button type="button" className="gp-btn gp-primary" style={{ minHeight: 44 }} onClick={() => respond(f.user_id, true)}>Accept</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="gp-stack" style={{ gridColumn: "span 5", gap: 12 }}>
          <div className="gp-sec"><h2>Add friends</h2></div>
          <div className="gp-list">
            <div>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                <span className="gp-sub">Your code</span>
                <b style={{ fontSize: 22, letterSpacing: "0.08em", fontVariantNumeric: "tabular-nums" }}>{friends.data?.myCode ?? "–"}</b>
              </span>
              {friends.data && <CopyButton value={friends.data.myCode} onFail={() => setMsg("Couldn't copy. Select the code and copy it by hand.")} />}
            </div>
            <form onSubmit={(e) => (e.preventDefault(), add())}>
              <input className="gp-input" aria-label="Friend's code" style={{ flex: 1 }} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Their code" maxLength={12} autoComplete="off" />
              <button className="gp-btn gp-primary" style={{ minHeight: 46 }} disabled={code.length < 6}>Add</button>
            </form>
          </div>
          {msg && <span role="status" className="gp-sub" style={{ padding: "0 4px" }}>{msg}</span>}
          {mine.length > 0 && (
            <>
              <div className="gp-sec"><h2>Your friends</h2><AvatarCircles names={mine.filter((f) => f.status === "accepted").map((f) => f.nickname)} /></div>
              <AnimatedList className="gp-list gp-anim">
                {mine.map((f) => (
                  <div key={f.user_id}>
                    <span style={{ flex: 1, minWidth: 0 }}>{f.nickname}{f.status === "pending" && <span className="gp-sub"> · request sent</span>}</span>
                    <button type="button" className="gp-btn" onClick={() => unfriend(f.user_id, f.nickname, f.status === "pending")}>{f.status === "pending" ? "Cancel" : "Remove"}</button>
                  </div>
                ))}
              </AnimatedList>
            </>
          )}
          {board.data && Object.keys(board.data.subjects).length > 0 && (
            <>
              <div className="gp-sec"><h2>Homework by subject</h2></div>
              <div className="gp-list">
                {Object.entries(board.data.subjects).map(([subject, people]) => (
                  <div key={subject} style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                    <b>{subject}</b>
                    <span className="gp-sub">{people.map((p) => `${p.isMe ? "You" : p.nickname} ${p.homeworkDone}`).join(" · ")}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
