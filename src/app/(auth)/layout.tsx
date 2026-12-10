import "../(app)/app.css";
import "../landing.css";
import { BrandLogo } from "@/components/gp/brand";
import { Pal } from "@/components/gp/pal";
import { DiaryPage, Plan } from "@/components/gp/demo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="gp lp au">
      <aside className="au-side">
        <BrandLogo href="/" />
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
      <main className="au-form">
        <BrandLogo href="/" className="au-mob-logo" />
        {children}
      </main>
    </div>
  );
}
