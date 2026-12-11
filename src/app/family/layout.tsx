import "../(app)/app.css";
import "../(app)/kit.css";
import "./family.css";
import { Suspense } from "react";
import { FamilyTop } from "./top";

export const metadata = { title: "Students · GrindPal", robots: { index: false } };

export default function FamilyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="gp fm">
      <FamilyTop />
      <main className="fm-main"><Suspense>{children}</Suspense></main>
    </div>
  );
}
