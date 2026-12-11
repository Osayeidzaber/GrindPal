"use client";
import "./(app)/app.css";
import "./(app)/kit.css";
import { Oops } from "@/components/gp/oops";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <Oops title="Something broke on our side." body="Your work is saved. Try again, and if it keeps happening, come back in a few minutes." detail="This page couldn't load." retry={retry} />;
}
