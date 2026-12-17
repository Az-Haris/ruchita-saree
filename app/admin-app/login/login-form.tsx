"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  const signedIn = state?.ok === true;
  useEffect(() => {
    if (signedIn) window.location.replace("/");
  }, [signedIn]);
  const failed = state?.ok === false ? state : null;
  return (
    <form action={action} className="flex flex-col gap-4">
      <Input label="Email" name="email" type="email" autoComplete="username" defaultValue={failed?.email} required />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      {failed && <p role="alert" className="text-sm text-maroon">{failed.error}</p>}
      <Button disabled={pending || signedIn}>{pending || signedIn ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
