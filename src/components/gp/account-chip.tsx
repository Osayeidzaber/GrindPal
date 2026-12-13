"use client";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import { Popover } from "@/components/cult/popover";
import { clearPrefs } from "@/components/gp/prefs";
import { Avatar } from "./avatar";

type Me = { email: string | null; demo: boolean; profile: { nickname: string; role: string; companion: string; avatar?: string | null } };

/** Who's signed in, at a glance: initial, name, email. Tap for account actions. */
export function AccountChip() {
  const me = useApi<Me>("/api/me");
  const router = useRouter();
  if (!me.data) return <span className="ac ac-skel" aria-hidden />;
  const { profile, email, demo } = me.data;
  const out = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    clearPrefs();
    router.replace("/login");
  };
  return (
    <Popover align="right" sheet="Account" label={
      <span className="ac">
        <Avatar value={profile.avatar} name={profile.nickname} size={36} />
        <span className="ac-txt"><b>{profile.nickname}</b><small>{demo ? "Demo account" : "Account"}</small></span>
      </span>
    }>
      <div className="ac-card">
        <Avatar value={profile.avatar} name={profile.nickname} size={64} />
        <b>{profile.nickname}</b>
        <span className="gp-sub">{email}</span>
        <span className="gp-sub">{profile.role.charAt(0).toUpperCase() + profile.role.slice(1)} account{demo ? " · demo" : ""}</span>
      </div>
      {profile.role === "student" && (
        <button type="button" className="gp-btn" style={{ width: "100%" }} onClick={() => router.push("/parent-view")}>View as parent</button>
      )}
      <div className="pv-row">
        <button type="button" className="gp-btn" onClick={() => router.push("/settings")}>Settings</button>
        <button type="button" className="gp-btn" onClick={out}>{demo ? "Leave demo" : "Log out"}</button>
      </div>
    </Popover>
  );
}
