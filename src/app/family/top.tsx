"use client";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/gp/brand";
import { clearPrefs } from "@/components/gp/prefs";
import { api } from "@/lib/client";

export function FamilyTop() {
  const router = useRouter();
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    clearPrefs();
    router.push("/login");
  };
  return (
    <header className="gp-top fm-top">
      <BrandLogo href="/family" />
      <span className="fm-tag">Parent &amp; teacher</span>
      <button type="button" className="gp-btn fm-out" onClick={logout}>Log out</button>
    </header>
  );
}
