"use client";

import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Users,
  X,
} from "lucide-react";
import type { AuthenticatedUser } from "@/lib/models/canonical";
import { invalidateApiCache } from "@/lib/http/client-cache";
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
    <>
      {/* Brand header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/90 px-3.5">
        <Link
          href="/admin"
          onClick={isMobile ? () => setMobileOpen(false) : undefined}
          className="flex items-center gap-2.5"
        >
          <BrandIcon size={26} />
          <div className="leading-tight">
            <p className="text-xs font-semibold tracking-tight text-white">Administration</p>
            <p className="text-[10px] font-medium text-slate-400">Company control plane</p>
          </div>
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Grouped nav items */}
      <nav aria-label="Admin workspace" className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
        {adminNavGroups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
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
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? "text-white" : "text-slate-400"}`}
                    strokeWidth={1.75}
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className="mx-2.5 mb-2.5 shrink-0 rounded-lg border border-slate-800 bg-slate-800/50 p-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-blue-500/30 bg-blue-600/20 text-[11px] font-semibold text-blue-200">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">{user.name}</p>
            <p className="truncate text-[11px] text-slate-400">
              {user.role === "ADMIN" ? "Admin" : "Manager"} · Company
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            title="Sign out"
            className="shrink-0 rounded-md border border-slate-700/80 p-1.5 text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <AdminWorkspaceContext.Provider value={user}>
      <div className="flex h-dvh w-full bg-[#F8FAFC]">
        <a
          href="#admin-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-lg focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
        >
          Skip to admin content
        </a>

        {/* Desktop Left Rail */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-900 lg:flex">
          {renderSidebarInner(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-[80] flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex h-dvh w-64 max-w-[82vw] flex-col border-r border-slate-800 bg-slate-900 shadow-xl">
              {renderSidebarInner(true)}
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F8FAFC]">
          <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open admin navigation"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="truncate text-sm font-medium text-slate-700">
                {activeNav?.name ?? "Admin Workspace"}
              </span>
              <span className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Company scope
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden text-xs text-slate-500 sm:inline">
                {user.name}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 lg:hidden cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </header>

          <main
            id="admin-main"
            className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6"
          >
            {children}
          </main>
        </div>
      </div>
    </AdminWorkspaceContext.Provider>
  );
}
