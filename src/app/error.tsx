"use client";
import "./(app)/app.css";
import { Oops } from "@/components/gp/oops";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <Oops title="Something went wrong" body="This page hit a problem. Nothing you saved was lost." retry={retry} />;
}
