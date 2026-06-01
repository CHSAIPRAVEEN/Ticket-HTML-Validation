"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";

interface TopNavProps {
  user?: {
    name?: string | null;
    email?: string | null;
  };
}

export function TopNav({ user }: TopNavProps) {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-8 flex h-14 items-center justify-between">
        <Link href="/" className="text-sm font-semibold text-neutral-900">
          TicketValidate
        </Link>
        {user && (
          <div className="flex items-center gap-4">
            <span className="text-xs text-neutral-500">{user.email}</span>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
            >
              sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
