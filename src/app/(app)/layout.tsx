import "./app.css";
import "./kit.css";
import { Suspense } from "react";
import { Shell } from "@/components/gp/shell";

// Suspense: the shell reads the pathname, which /exam/[id] only knows at request time.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
