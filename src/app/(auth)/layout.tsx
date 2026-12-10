import "../(app)/app.css";
import "../landing.css";
import Image from "next/image";
import Link from "next/link";
import { Pal } from "@/components/gp/pal";
import { DiaryPage, Plan } from "@/components/gp/demo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="gp lp au">
      <aside className="au-side">
        <Link href="/" className="gp-logo">
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          grindpal
        </Link>
        <div className="au-pitch">
          <h2 className="lp-h2">Your school diary in. Tonight&apos;s plan out.</h2>
          <div className="au-demo" aria-hidden>
            <DiaryPage />
            <Plan />
            <div className="lp-pal"><Pal state="welcome" size={76} /></div>
          </div>
        </div>
        <p className="lp-chip"><span aria-hidden>✓</span> Photos are deleted as soon as they&apos;re read</p>
      </aside>
      <main className="au-form">{children}</main>
    </div>
  );
}
