"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Search } from "lucide-react";
import Sidebar, { getRouteTitle } from "@/components/Sidebar";
import ClientAccountSwitcher from "@/components/ClientAccountSwitcher";
import ActiveTimeTracker from "@/components/operations/ActiveTimeTracker";
import { CommandPalette } from "@/components/CommandPalette";
import { useClientAccount } from "@/context/ClientAccountContext";
import { isAdminWorkspaceRole } from "@/lib/auth/roles";

export default function ClientLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, activeClientAccount, clientAccounts, selectClientAccount } = useClientAccount();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const routeTitle = getRouteTitle(pathname);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className="flex h-dvh w-full bg-white text-[#0D0E11]"
      style={{ "--dashboard-header-height": "3rem" } as CSSProperties}
    >
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-md focus:bg-[#0D0E11] focus:px-3 py-1.5 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to workspace content
      </a>

      {/* Attio / Linear Light Navigation Rail */}
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
        {/* Whisper-thin 48px Sticky Workspace Bar */}
        <header className="sticky top-0 z-[60] flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] text-[#4B5162] transition-colors hover:bg-[#F7F8F9] hover:text-[#0D0E11] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
              {activeClientAccount.id && (
                <>
                  <span className="hidden max-w-44 truncate font-medium text-[#6E7485] sm:inline">
                    {activeClientAccount.name}
                  </span>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#C4C9D4] sm:inline" />
                </>
              )}
              <span className="truncate font-semibold text-[#0D0E11]">{routeTitle}</span>
            </nav>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <ActiveTimeTracker />
            <div className="hidden sm:block">
              <ClientAccountSwitcher />
            </div>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              title="Quick search (Ctrl+K / ⌘K)"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F8F9] text-[#606673] transition-colors hover:border-[#D1D5DB] hover:bg-white hover:text-[#0D0E11] lg:hidden cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Full-Bleed Crisp Canvas */}
        <main
          id="workspace-main"
          className="min-h-0 flex-1 overflow-y-auto bg-white p-4 sm:p-6"
        >
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        mode="agent"
        clientAccounts={clientAccounts}
        activeClientId={activeClientAccount.id}
        onSelectClient={selectClientAccount}
        isAdmin={Boolean(user && isAdminWorkspaceRole(user.role))}
      />
    </div>
  );
}
