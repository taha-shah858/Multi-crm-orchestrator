"use client";

import { useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import Sidebar, { getRouteTitle } from "@/components/Sidebar";
import ClientAccountSwitcher from "@/components/ClientAccountSwitcher";
import ActiveTimeTracker from "@/components/operations/ActiveTimeTracker";

export default function ClientLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const routeTitle = getRouteTitle(pathname);

  return (
    <div
      className="flex h-dvh w-full bg-[#F8FAFC]"
      style={{ "--dashboard-header-height": "3.5rem" } as CSSProperties}
    >
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-lg focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to workspace content
      </a>

      {/* Sidebar */}
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F8FAFC]">
        {/* Top App Header */}
        <header className="sticky top-0 z-[60] flex h-[var(--dashboard-header-height)] shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="hidden truncate text-sm font-medium text-slate-700 sm:inline">
              {routeTitle}
            </span>
          </div>

          {/* Active work timer & unmistakable active-client context switcher */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <ActiveTimeTracker />
            <ClientAccountSwitcher />
          </div>
        </header>

        {/* Main Content */}
        <main
          id="workspace-main"
          className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
