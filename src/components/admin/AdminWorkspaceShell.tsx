"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Package,
  Search,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import type { AuthenticatedUser } from "@/lib/models/canonical";
import { invalidateApiCache } from "@/lib/http/client-cache";
import { CommandPalette } from "@/components/CommandPalette";
import BrandIcon from "@/components/ui/BrandIcon";

const adminNavGroups: Array<{
  label: string;
  items: Array<{ name: string; href: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { name: "Business Analytics", href: "/admin/analytics", icon: ChartNoAxesCombined },
    ],
  },
  {
    label: "Organization",
    items: [
      { name: "Agents / Team", href: "/admin/agents", icon: Users },
      { name: "Client Accounts", href: "/admin/clients", icon: Building2 },
      { name: "Products", href: "/admin/products", icon: Package },
      { name: "Assignments", href: "/admin/assignments", icon: ClipboardCheck },
    ],
  },
  {
    label: "Operations & Finance",
    items: [
      { name: "Sales Operations", href: "/admin/operations", icon: BriefcaseBusiness },
      { name: "Commissions", href: "/admin/commissions", icon: CircleDollarSign },
    ],
  },
  {
    label: "System",
    items: [
      { name: "Integrations / Sync", href: "/admin/integrations", icon: Network },
      { name: "Audit Logs", href: "/admin/audit", icon: Activity },
    ],
  },
];

const flatNavigation = adminNavGroups.flatMap((group) => group.items);

const AdminWorkspaceContext = createContext<AuthenticatedUser | null>(null);

export function useAdminWorkspaceUser() {
  const user = useContext(AdminWorkspaceContext);
  if (!user) throw new Error("useAdminWorkspaceUser must be used inside AdminWorkspaceShell");
  return user;
}

export default function AdminWorkspaceShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();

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

  const activeNav = flatNavigation.find((item) =>
    item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href),
  );

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    invalidateApiCache();
    router.replace("/login");
    router.refresh();
  };

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#F7F8F9] text-[#0D0E11]">
      <div className="shrink-0 border-b border-[#E5E7EB] px-2.5 py-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/admin"
            onClick={isMobile ? () => setMobileOpen(false) : undefined}
            className="flex items-center gap-2.5 py-1"
          >
            <BrandIcon size={24} />
            <div className="leading-tight">
              <p className="text-[12.5px] font-semibold tracking-tight text-[#0D0E11]">Administration</p>
              <p className="text-[10.5px] text-[#6E7485]">Company control plane</p>
            </div>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-[#606673] hover:bg-[#ECEEF2] hover:text-[#0D0E11] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isMobile) setMobileOpen(false);
            setPaletteOpen(true);
          }}
          className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] text-[#6E7485] transition-colors hover:border-[#D1D5DB] hover:text-[#0D0E11] cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-[#868C98]" />
            <span>Quick jump…</span>
          </span>
          <kbd className="rounded border border-[#E5E7EB] bg-[#F7F8F9] px-1 font-mono text-[10px] text-[#6E7485]">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav aria-label="Admin workspace" className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
        {adminNavGroups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="px-2 pb-1 text-[10.5px] font-medium text-[#868C98]">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active =
                item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  onClick={isMobile ? () => setMobileOpen(false) : undefined}
                  className={`flex items-center gap-2 rounded-[7px] px-2 py-1.5 text-[13px] transition-colors duration-100 ${
                    active
                      ? "bg-[#ECEEF2] font-medium text-[#0D0E11]"
                      : "font-normal text-[#4B5162] hover:bg-[#EFEFF2]/80 hover:text-[#0D0E11]"
                  }`}
                >
                  <Icon
                    className={`h-[15px] w-[15px] shrink-0 ${active ? "text-[#4F46E5]" : "text-[#7C8292]"}`}
                    strokeWidth={active ? 2 : 1.75}
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[#E5E7EB] p-2">
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#D1D5DB] bg-white text-[10.5px] font-semibold text-[#0D0E11]">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[12px] font-medium text-[#0D0E11]">{user.name}</p>
            <p className="truncate text-[10.5px] text-[#6E7485]">
              {user.role === "ADMIN" ? "Administrator" : "Manager"}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="shrink-0 rounded-md p-1.5 text-[#6E7485] transition-colors hover:bg-[#ECEEF2] hover:text-[#0D0E11] cursor-pointer"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            title="Sign out"
            className="shrink-0 rounded-md p-1.5 text-[#6E7485] transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminWorkspaceContext.Provider value={user}>
      <div className="flex h-dvh w-full bg-white text-[#0D0E11]">
        <a
          href="#admin-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-md focus:bg-[#0D0E11] focus:px-3 py-1.5 focus:text-xs focus:font-medium focus:text-white"
        >
          Skip to admin content
        </a>

        <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E5E7EB] bg-[#F7F8F9] lg:flex">
          {renderSidebarInner(false)}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-[80] flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#0D0E11]/35 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex h-dvh w-64 max-w-[82vw] flex-col border-r border-[#E5E7EB] bg-[#F7F8F9] shadow-xl">
              {renderSidebarInner(true)}
            </aside>
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
          <header className="sticky top-0 z-50 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-xs lg:px-6">
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open admin navigation"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] text-[#4B5162] hover:bg-[#F7F8F9] hover:text-[#0D0E11] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="hidden font-medium text-[#6E7485] sm:inline">Administration</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-[#C4C9D4] sm:inline" />
              <span className="truncate font-semibold text-[#0D0E11]">
                {activeNav?.name ?? "Dashboard"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#4B5162] sm:inline-flex">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Company scope
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#4B5162] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 lg:hidden cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </header>

          <main
            id="admin-main"
            className="min-h-0 flex-1 overflow-y-auto bg-white p-4 sm:p-6"
          >
            {children}
          </main>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        mode="admin"
      />
    </AdminWorkspaceContext.Provider>
  );
}
