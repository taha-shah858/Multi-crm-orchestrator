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
  Search,
  ChevronsUpDown,
  Check,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { isAdminWorkspaceRole } from "@/lib/auth/roles";
import { invalidateApiCache } from "@/lib/http/client-cache";
import BrandIcon from "@/components/ui/BrandIcon";

export const WORKSPACE_NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { name: "Operations Hub", href: "/", icon: LayoutGrid },
      { name: "Integrations", href: "/integrations", icon: Network },
    ],
  },
  {
    label: "Records",
    items: [
      { name: "Lead Directory", href: "/leads", icon: Users },
      { name: "Client CRM", href: "/client-crm", icon: Briefcase },
      { name: "Timeline", href: "/timeline", icon: TrendingUp },
    ],
  },
  {
    label: "Engage & AI",
    items: [
      { name: "Smart Dialer", href: "/dialer", icon: Phone },
      { name: "Lead Intelligence", href: "/copilot", icon: Bot },
      { name: "Script Architect", href: "/scripts", icon: FilePenLine },
      { name: "Calendar", href: "/calendar", icon: Calendar },
      { name: "Documents", href: "/documents", icon: FileText },
    ],
  },
  {
    label: "Revenue & Time",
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
  onOpenPalette,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onOpenPalette?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    activeClientAccount,
    clientAccounts,
    selectClientAccount,
    isClientAccountReady,
  } = useClientAccount();
  const { isDark, toggleTheme } = useTheme();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(244);
  const [isResizing, setIsResizing] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherError, setSwitcherError] = useState<string | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = e.clientX;
      if (newWidth >= 216 && newWidth <= 320) setSidebarWidth(newWidth);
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

  useEffect(() => {
    if (!switcherOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [switcherOpen]);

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

  const clientInitials = (activeClientAccount.name || "MC")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const renderNavContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col overflow-hidden bg-[#F7F8F9] text-[#0D0E11]">
      {/* Top Attio-Style Workspace & Client Switcher */}
      <div className="relative shrink-0 border-b border-[#E5E7EB] px-2.5 py-2.5" ref={!isMobile ? switcherRef : undefined}>
        <div className={`flex items-center gap-1.5 ${collapsed ? "justify-center" : "justify-between"}`}>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setSwitcherOpen((open) => !open)}
              disabled={!isClientAccountReady || !clientAccounts.length}
              aria-expanded={switcherOpen}
              aria-label="Switch active client account"
              className="group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#ECEEF2] disabled:opacity-60 cursor-pointer"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0D0E11] text-[10px] font-semibold tracking-tight text-white">
                {clientInitials}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[12.5px] font-semibold text-[#0D0E11]">
                  {activeClientAccount.id ? activeClientAccount.name : "Multi-CRM"}
                </span>
                <span className="block truncate text-[10.5px] text-[#6E7485]">
                  {activeClientAccount.id ? "Active client workspace" : "Loading workspace…"}
                </span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[#868C98] group-hover:text-[#0D0E11]" />
            </button>
          ) : (
            <Link
              href="/"
              title={activeClientAccount.name}
              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-[#ECEEF2]"
            >
              <BrandIcon size={22} />
            </Link>
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-[#606673] hover:bg-[#ECEEF2] hover:text-[#0D0E11] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSwitcherOpen(false);
                setIsCollapsed(!isCollapsed);
              }}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="shrink-0 rounded-md p-1.5 text-[#6E7485] transition-colors hover:bg-[#ECEEF2] hover:text-[#0D0E11] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Client Switcher Dropdown Popover */}
        {switcherOpen && !collapsed && (
          <div className="animate-palette-in absolute left-2.5 right-2.5 top-[calc(100%-2px)] z-50 rounded-lg border border-[#D1D5DB] bg-white p-1 shadow-lg">
            <p className="px-2 py-1 text-[10.5px] font-medium text-[#868C98]">
              Switch client account
            </p>
            <div className="max-h-60 overflow-y-auto">
              {clientAccounts.map((account) => {
                const isCurrent = account.id === activeClientAccount.id;
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => {
                      setSwitcherError(null);
                      setSwitcherOpen(false);
                      void selectClientAccount(account.id).catch((reason) =>
                        setSwitcherError(
                          reason instanceof Error ? reason.message : "Client selection failed.",
                        ),
                      );
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#F2F4F7] font-medium text-[#0D0E11]"
                        : "text-[#374151] hover:bg-[#F7F8F9]"
                    }`}
                  >
                    <span className="truncate">{account.name}</span>
                    {isCurrent && <Check className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />}
                  </button>
                );
              })}
            </div>
            {switcherError && (
              <p role="alert" className="px-2 py-1 text-[11px] text-rose-700">
                {switcherError}
              </p>
            )}
          </div>
        )}

        {/* Quick Search / Command Palette Entry (⌘K) */}
        {!collapsed && onOpenPalette && (
          <button
            type="button"
            onClick={() => {
              if (isMobile) onCloseMobile?.();
              onOpenPalette();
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
        )}
      </div>

      {/* Grouped High-Density Navigation */}
      <nav
        aria-label="Agent workspace navigation"
        className="flex-1 space-y-4 overflow-y-auto px-2 py-3"
      >
        {user && isAdminWorkspaceRole(user.role) && (
          <div className="space-y-0.5">
            <Link
              href="/admin"
              prefetch={true}
              onClick={isMobile ? onCloseMobile : undefined}
              title={collapsed ? "Admin Console" : undefined}
              className={`flex items-center gap-2 rounded-[7px] border border-[#E5E7EB] bg-white px-2 py-1.5 text-[12.5px] font-medium text-[#0D0E11] hover:bg-[#ECEEF2] transition-colors ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <Shield strokeWidth={1.75} className="h-3.5 w-3.5 shrink-0 text-[#4B5162]" />
              {!collapsed && <span className="truncate">Admin Console</span>}
            </Link>
          </div>
        )}

        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed && (
              <p className="px-2 pb-1 text-[10.5px] font-medium text-[#868C98]">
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
                  className={`flex items-center gap-2 rounded-[7px] px-2 py-1.5 text-[13px] transition-colors duration-100 ${
                    collapsed ? "justify-center py-2" : ""
                  } ${
                    isActive
                      ? "bg-[#ECEEF2] font-medium text-[#0D0E11]"
                      : "font-normal text-[#4B5162] hover:bg-[#EFEFF2]/80 hover:text-[#0D0E11]"
                  }`}
                >
                  <Icon
                    strokeWidth={isActive ? 2 : 1.75}
                    className={`h-[15px] w-[15px] shrink-0 ${
                      isActive ? "text-[#4F46E5]" : "text-[#7C8292]"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Profile & Sign Out */}
      <div className="shrink-0 border-t border-[#E5E7EB] p-2">
        <div
          className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${
            collapsed ? "flex-col justify-center" : ""
          }`}
        >
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#D1D5DB] bg-white text-[10.5px] font-semibold text-[#0D0E11]">
            {user?.name?.slice(0, 2).toUpperCase() ?? "—"}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-medium text-[#0D0E11]">
                {user?.name ?? "Loading…"}
              </p>
              <p className="truncate text-[10.5px] text-[#6E7485]">
                {user?.role === "ADMIN"
                  ? "Administrator"
                  : user?.role === "MANAGER"
                  ? "Manager"
                  : "Sales agent"}
              </p>
            </div>
          )}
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
            onClick={() => void signOut()}
            disabled={isSigningOut}
            aria-label="Sign out"
            title="Sign out"
            className="shrink-0 rounded-md p-1.5 text-[#6E7485] transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        ref={sidebarRef}
        className={`relative hidden lg:flex shrink-0 flex-col h-dvh sticky top-0 z-30 border-r border-[#E5E7EB] bg-[#F7F8F9] ${
          isResizing ? "transition-none" : "transition-[width] duration-150 ease-out"
        }`}
        style={{ width: isCollapsed ? "58px" : `${sidebarWidth}px` }}
      >
        {renderNavContent(isCollapsed, false)}

        {!isCollapsed && (
          <div
            className="absolute top-0 right-0 z-40 h-full w-1 cursor-col-resize transition-colors hover:bg-[#4F46E5]/30"
            onMouseDown={() => setIsResizing(true)}
            title="Drag to resize sidebar"
          />
        )}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[80] flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0D0E11]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-dvh w-64 max-w-[82vw] flex-col border-r border-[#E5E7EB] bg-[#F7F8F9] shadow-xl">
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
