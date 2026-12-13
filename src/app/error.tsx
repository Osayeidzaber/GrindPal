"use client";
import { useEffect } from "react";
import { Oops } from "@/components/gp/oops";
import { reportError } from "@/components/gp/error-reporter";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError("boundary", error), [error]);
  return <Oops title="Something broke on our side." body="Your work is saved. Try again, and if it keeps happening, come back in a few minutes." detail="This page couldn't load." retry={retry} />;
}
