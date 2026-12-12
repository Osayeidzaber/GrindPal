import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "./brand";

/** Shared body for the 404 and error pages: sleepy Pal for "not here", panic Pal for "broke", one way back to Today. */
export function Oops({ code, title, body, detail, retry }: { code?: string; title: string; body: string; detail?: string; retry?: () => void }) {
  const mood = retry ? "panic" : "sleepy";
  return (
    <main className="gp oops">
      <BrandLogo href="/" />
      <div className="oops-card">
        <Image className="oops-pal" src={`/pal/png/${mood}-512.png`} alt={retry ? "Pal, panicking" : "Pal, asleep at the desk"} width={200} height={200} priority />
        <div className="oops-copy">
          {code && <span className="oops-code" aria-label={`Error ${code}`}>{code}</span>}
          <h1>{title}</h1>
          <p>{body}</p>
          {detail && <p className="err">{detail}</p>}
          <div className="oops-actions">
            {retry ? (
              <>
                <button type="button" className="btn pri" onClick={retry}>Try again</button>
                <Link href="/dashboard" className="btn">Back to Today</Link>
              </>
            ) : (
              <>
                <Link href="/dashboard" className="btn pri">Back to Today</Link>
                <Link href="/" className="btn">Home page</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
