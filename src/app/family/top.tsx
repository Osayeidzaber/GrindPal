"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function FamilyTop() {
  const router = useRouter();
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  };
  return (
    <header className="gp-top fm-top">
      <Link href="/family" className="gp-logo">
        <Image src="/pal/png/icon-256.png" alt="" width={32} height={32} style={{ borderRadius: 10 }} />
        grindpal
      </Link>
      <span className="fm-tag">Parent &amp; teacher</span>
      <button type="button" className="gp-btn fm-out" onClick={logout}>Log out</button>
    </header>
  );
}
