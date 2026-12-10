"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/client";
import { useSlidingPill } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Today" },
  { href: "/diary", label: "Diary" },
  { href: "/schedule", label: "Planner" },
  { href: "/subjects", label: "Subjects" },
  { href: "/learn", label: "Study" },
  { href: "/focus", label: "Focus" },
  { href: "/goals", label: "Goals" },
  { href: "/friends", label: "Friends" },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { ref, pill } = useSlidingPill('[aria-current="page"]', [path]);
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  };
  return (
    <div className="gp">
      <div className="gp-top">
        <Link href="/dashboard" className="gp-logo">
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          grindpal
        </Link>
        <nav ref={ref} aria-label="Main" className="gp-nav">
          {pill}
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path.startsWith(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <button type="button" className="gp-btn" onClick={logout}>
          Log out
        </button>
      </div>
      <main className="gp-main gp-in">{children}</main>
    </div>
  );
}
