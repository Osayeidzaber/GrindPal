import "./app.css";
import { Shell } from "@/components/gp/shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <Shell>{children}</Shell>;
}
