import "./(app)/app.css";
import { Oops } from "@/components/gp/oops";

export default function NotFound() {
  return <Oops title="Page not found" body="That page doesn't exist or has moved. Your plan is safe." />;
}
