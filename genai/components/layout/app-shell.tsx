import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { TopNav } from "./top-nav";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav
        user={
          session?.user
            ? {
                name: session.user.name,
                email: session.user.email,
              }
            : undefined
        }
      />
      <main className="flex-1">{children}</main>
    </div>
  );
}
