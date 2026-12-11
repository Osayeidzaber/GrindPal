import "../(app)/app.css";
import "../(app)/kit.css";
import "../landing.css";
import { BrandLogo } from "@/components/gp/brand";
import { AuthSide } from "@/components/gp/auth-side";
import { WipeReveal } from "@/components/gp/wipe";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="gp lp au">
      <WipeReveal />
      <AuthSide />
      <main className="au-form">
        <BrandLogo href="/" className="au-mob-logo" />
        {children}
      </main>
    </div>
  );
}
