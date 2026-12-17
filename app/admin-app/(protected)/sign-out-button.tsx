"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/admin/actions";

export function SignOutButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await logout();
          window.location.replace("/login");
        })
      }
    >
      Sign out
    </Button>
  );
}
