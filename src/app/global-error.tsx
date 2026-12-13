"use client";
import "./globals.css";
import "./(app)/app.css";
import "./(app)/kit.css";
import "./desk.css";
import { useEffect } from "react";
import { Oops } from "@/components/gp/oops";
import { reportError } from "@/components/gp/error-reporter";

// Replaces the root layout when it fails, so it brings its own <html>/<body>.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError("boundary", error), [error]);
  return (
    <html lang="en">
      <body>
        <Oops title="Something went wrong" body="GrindPal hit a problem loading. Nothing you saved was lost." retry={retry} />
      </body>
    </html>
  );
}
