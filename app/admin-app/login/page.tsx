import { redirect } from "next/navigation";
import { assertAdminHost, getAdmin } from "@/lib/admin/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  await assertAdminHost();
  if (await getAdmin()) redirect("/");
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-center text-3xl text-maroon">Admin sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
