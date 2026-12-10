import { Suspense } from "react";
import { AuthForm } from "@/components/gp/auth-form";

export default function Login() {
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
