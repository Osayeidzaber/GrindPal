import "../(app)/app.css";
import "../landing.css";
import Image from "next/image";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="gp au">
      <aside className="au-side">
        <Link href="/" className="gp-logo">
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          grindpal
        </Link>
        <div className="gp-stack" style={{ gap: 20, alignItems: "flex-start" }}>
          <Pal state="welcome" size={150} />
          <h2 className="gp-big" style={{ fontSize: 44, lineHeight: 1.05, maxWidth: 440 }}>Tonight&apos;s homework, sorted before dinner.</h2>
          <div className="gp-stack" style={{ gap: 10, color: "oklch(0.92 0.04 310)" }}>
            <span>Snap your diary, get a plan</span>
            <span>Focus timer per subject</span>
            <span>Practice tests on your topics</span>
          </div>
        </div>
        <span style={{ fontSize: 13, color: "oklch(0.85 0.05 310)" }}>For students only. Your data stays yours.</span>
      </aside>
      <main className="au-form">{children}</main>
    </div>
  );
}
