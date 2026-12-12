"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useClientAccount } from "@/context/ClientAccountContext";
import {
  LayoutGrid,
  Network,
  Users,
  Phone,
  TrendingUp,
  Bot,
  WalletCards,
  Calendar,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Briefcase,
  Shield,
  Clock3,
  FilePenLine,
  X,
} from "lucide-react";
import { isAdminWorkspaceRole } from "@/lib/auth/roles";
import { invalidateApiCache } from "@/lib/http/client-cache";
import BrandIcon from "@/components/ui/BrandIcon";

export const WORKSPACE_NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { name: "Home Dashboard", href: "/", icon: LayoutGrid },
      { name: "Integrations Hub", href: "/integrations", icon: Network },
    ],
  },
  {
    label: "CRM & Pipeline",
    items: [
      { name: "Unified Lead Directory", href: "/leads", icon: Users },
      { name: "Client CRM", href: "/client-crm", icon: Briefcase },
      { name: "Aggregation Timeline", href: "/timeline", icon: TrendingUp },
    ],
  },
  {
    label: "Engage & AI",
    items: [
      { name: "Twilio Smart Dialer", href: "/dialer", icon: Phone },
      { name: "AI Copilot Suite", href: "/copilot", icon: Bot },
      { name: "Script Architect", href: "/scripts", icon: FilePenLine },
      { name: "Calendar Planner", href: "/calendar", icon: Calendar },
      { name: "Documents & Proposals", href: "/documents", icon: FileText },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Sales Operations", href: "/operations", icon: WalletCards },
      { name: "Time Audit", href: "/time-audit", icon: Clock3 },
    ],
  },
] as const;

export function getRouteTitle(pathname: string | null): string {
  if (!pathname) return "Workspace";
  for (const group of WORKSPACE_NAV_GROUPS) {
    for (const item of group.items) {
      if (item.href === pathname) return item.name;
    }
  }
  return "Workspace";
}

export default function Sidebar({
  mobileOpen = false,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useClientAccount();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(248);
  const [isResizing, setIsResizing] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);

  /* Drag-to-resize */
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = e.clientX;
      if (newWidth >= 216 && newWidth <= 360) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  const signOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      invalidateApiCache();
      router.replace("/login");
      router.refresh();
    } catch {
      setIsSigningOut(false);
    }
  };

  const renderNavContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Brand Header */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-slate-800/90 px-3 ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        {!collapsed && (
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 overflow-hidden rounded-md py-1 focus-visible:outline-none"
          >
            <BrandIcon size={26} />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold tracking-tight text-white">
                Multi-CRM
              </p>
              <p className="truncate text-[10px] font-medium text-slate-400">
                Orchestrator
              </p>
            </div>
          </Link>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="shrink-0 rounded-md p-1.5 text-slate-400 transition-colors duration-150 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 text-blue-400" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Agent workspace navigation"
        className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3"
      >
        {user && isAdminWorkspaceRole(user.role) && (
          <div className="space-y-0.5">
            <Link
              href="/admin"
              prefetch={true}
              onClick={isMobile ? onCloseMobile : undefined}
              title={collapsed ? "Admin Console" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-amber-200 transition-colors duration-150 hover:bg-slate-800 hover:text-white ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <Shield strokeWidth={1.75} className="h-4 w-4 shrink-0 text-amber-400" />
              {!collapsed && <span className="truncate">Admin Console</span>}
            </Link>
          </div>
        )}

        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  aria-current={isActive ? "page" : undefined}
                  onClick={isMobile ? onCloseMobile : undefined}
                  title={collapsed ? item.name : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                    collapsed ? "justify-center py-2" : ""
                  } ${
                    isActive
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
                  }`}
                >
                  <Icon
                    strokeWidth={1.75}
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-white" : "text-slate-400"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Profile Bar */}
      <div
        className={`mx-2.5 mb-2.5 shrink-0 rounded-lg border border-slate-800 bg-slate-800/50 ${
          collapsed ? "flex flex-col items-center p-2" : "p-2.5"
        }`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-blue-500/30 bg-blue-600/20 text-[11px] font-semibold text-blue-200">
            {user?.name?.slice(0, 2).toUpperCase() ?? "—"}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white">
                {user?.name ?? "Loading…"}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {user?.role === "ADMIN"
                  ? "Administrator"
                  : user?.role === "MANAGER"
                  ? "Manager"
                  : "Sales agent"}
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={isSigningOut}
              aria-label="Sign out"
              title="Sign out"
              className="shrink-0 rounded-md border border-slate-700/80 p-1.5 text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-wait disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={isSigningOut}
            aria-label="Sign out"
            title="Sign out"
            className="mt-2 flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-wait disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Rail */}
      <aside
        ref={sidebarRef}
        className={`relative hidden lg:flex shrink-0 flex-col justify-between h-dvh sticky top-0 z-30 bg-slate-900 border-r border-slate-800 ${
          isResizing ? "transition-none" : "transition-[width] duration-200 ease-out"
        }`}
        style={{ width: isCollapsed ? "64px" : `${sidebarWidth}px` }}
      >
        {renderNavContent(isCollapsed, false)}

        {!isCollapsed && (
          <div
            className="absolute top-0 right-0 z-40 h-full w-1 cursor-col-resize transition-colors hover:bg-blue-500/50"
            onMouseDown={() => setIsResizing(true)}
            title="Drag to resize sidebar width"
          />
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-dvh w-64 max-w-[82vw] flex-col bg-slate-900 border-r border-slate-800 shadow-xl">
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
