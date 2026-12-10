import { Suspense } from "react";
import { AuthForm } from "@/components/gp/auth-form";

export default function Signup() {
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
