import "./(app)/app.css";
import "./(app)/kit.css";
import { Oops } from "@/components/gp/oops";

export default function NotFound() {
  return <Oops code="404" title="Pal looked everywhere." body="This page isn't here. It may have moved, or the link has a typo." />;
}
