import { auth } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { ValidationWorkspace } from "@/features/validation/validation-workspace";

export default async function HomePage() {
  const session = await auth();

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-6 lg:px-8 py-8 space-y-6">
        <h1 className="text-lg font-semibold text-neutral-900">
          Ticket Validation
        </h1>
        <ValidationWorkspace />
      </div>
    </AppShell>
  );
}
