// Adapted from Cult UI "TextureCard" (https://www.cult-ui.com, MIT): nested borders and a soft inner gradient
// that make a flat tile feel pressed out of material. Our dark tokens.
import type { ReactNode } from "react";

export function TextureCard({ children, glow }: { children: ReactNode; glow?: string }) {
  return (
    <div className="tx" style={glow ? ({ "--tx-glow": glow } as React.CSSProperties) : undefined}>
      <div className="tx-1"><div className="tx-2"><div className="tx-3">{children}</div></div></div>
    </div>
  );
}
