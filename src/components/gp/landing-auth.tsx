"use client";
import { useApi } from "@/lib/client";
import { WipeLink } from "./wipe";
import { DemoButton } from "./demo-button";

type Me = { profile: { role: string; onboarded: boolean } };

/** Where a signed-in visitor belongs; null while loading or signed out (401), so the page stays static. */
function useHome() {
  const me = useApi<Me>("/api/me").data;
  if (!me) return null;
  return me.profile.role !== "student" ? "/family" : !me.profile.onboarded ? "/setup" : "/dashboard";
}

export function NavEnd() {
  const home = useHome();
  return (
    <div className="lp2-nav-end">
      {home ? (
        <WipeLink href={home} className="btn lp2-nav-cta">Open the app</WipeLink>
      ) : (
        <>
          <WipeLink href="/login" className="lp2-link">Log in</WipeLink>
          <DemoButton className="btn lp2-nav-cta" label="Try the demo" compact />
        </>
      )}
    </div>
  );
}

/** The mint action: "Start free" for visitors, "Open the app" once signed in. */
export function StartCta() {
  const home = useHome();
  return <WipeLink href={home ?? "/signup"} className="btn pri lp2-cta">{home ? "Open the app" : "Start free"}</WipeLink>;
}
