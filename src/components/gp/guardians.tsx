"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { ErrorNote, Rows } from "@/components/gp/ui";

type Adult = { link_id: string; nickname: string; role: "parent" | "teacher"; linked_at: string };

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const time = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" });

/** Settings: student makes a one-time code for a parent or teacher account, and manages who is linked. */
export function Guardians() {
  const { data, error, loading, setData, reload } = useApi<{ links: Adult[] }>("/api/guardians");
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const make = async () => {
    setBusy(true);
    setErr(null);
    try {
      setCode(await api<{ code: string; expiresAt: string }>("/api/link-code", { method: "POST" }));
      setCopied(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied(true);
      toast.success("Code copied");
    } catch {
      setCopied(false);
    }
  };

  const remove = async (a: Adult) => {
    if (!data || !confirm(`Remove ${a.nickname}? They won't see your progress any more.`)) return;
    const before = data;
    setData({ links: data.links.filter((x) => x.link_id !== a.link_id) });
    try {
      await api(`/api/guardians/${a.link_id}`, { method: "DELETE" });
      toast(`${a.nickname} removed`);
    } catch (e) {
      setData(before);
      setErr((e as Error).message);
    }
  };

  return (
    <section className="gp-tile gp-stack" aria-labelledby="gd-h">
      <div>
        <h2 id="gd-h" className="gp-title">Parents and teachers</h2>
        <p className="gp-dim" style={{ fontSize: 14, marginTop: 4, maxWidth: "62ch", lineHeight: 1.5 }}>
          A parent or teacher makes their own GrindPal account, then enters your code to follow your focus time, homework done, grades and upcoming tests. They never see your notes, task details, friends or chats, and you can remove them any time.
        </p>
      </div>

      <div className="gd-make">
        <button type="button" className="gp-btn gp-primary" onClick={make} disabled={busy}>{busy ? "Making…" : code ? "Make a new code" : "Make a code"}</button>
        <button type="button" className="gp-btn" onClick={reload}>Refresh list</button>
      </div>
      <ErrorNote>{err}</ErrorNote>

      {code && (
        <div className="gd-fresh" role="status">
          <span className="gp-dim">Give this code to your parent or teacher. It works once, until {time(code.expiresAt)}.</span>
          <b className="gd-code" aria-label={`Code ${code.code.split("").join(" ")}`}>{code.code.slice(0, 4)} {code.code.slice(4)}</b>
          <div className="gd-actions">
            <button type="button" className="gp-btn" onClick={copy}>{copied ? "Copied" : "Copy code"}</button>
          </div>
        </div>
      )}

      {loading ? <Rows n={2} /> : error ? <ErrorNote>{error}</ErrorNote> : data && (
        data.links.length === 0 ? <p className="gp-dim" style={{ fontSize: 14 }}>No one is linked yet.</p> : (
          <ul className="gd-list">
            {data.links.map((a) => (
              <li key={a.link_id} className="gp-row">
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{a.nickname}</b> <span className="gd-role">{a.role}</span>
                  <span className="gp-dim" style={{ display: "block", fontSize: 13 }}>Linked {when(a.linked_at)}</span>
                </span>
                <button type="button" className="gp-btn" onClick={() => remove(a)}>Remove</button>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
