"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Clock3,
  FilePenLine,
  FileText,
  LayoutGrid,
  Moon,
  Network,
  Phone,
  Search,
  Shield,
  Sun,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import type { ClientAccountSummary } from "@/lib/models/canonical";

export interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  active?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  mode,
  clientAccounts = [],
  activeClientId,
  onSelectClient,
  isAdmin = false,
}: {
  open: boolean;
  onClose: () => void;
  mode: "agent" | "admin";
  clientAccounts?: ClientAccountSummary[];
  activeClientId?: string;
  onSelectClient?: (clientId: string) => Promise<void>;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (href: string) => {
      onClose();
      router.push(href);
    };

    const routeItems: PaletteItem[] =
      mode === "admin"
        ? [
            { id: "admin-home", group: "Admin views", label: "Command Center", hint: "/admin", icon: LayoutGrid, onSelect: () => go("/admin") },
            { id: "admin-analytics", group: "Admin views", label: "Business Analytics", hint: "/admin/analytics", icon: TrendingUp, onSelect: () => go("/admin/analytics") },
            { id: "admin-agents", group: "Admin views", label: "Agents & Team", hint: "/admin/agents", icon: Users, onSelect: () => go("/admin/agents") },
            { id: "admin-clients", group: "Admin views", label: "Client Accounts", hint: "/admin/clients", icon: Building2, onSelect: () => go("/admin/clients") },
            { id: "admin-assignments", group: "Admin views", label: "Client Assignments", hint: "/admin/assignments", icon: Briefcase, onSelect: () => go("/admin/assignments") },
            { id: "admin-ops", group: "Admin views", label: "Sales Operations", hint: "/admin/operations", icon: WalletCards, onSelect: () => go("/admin/operations") },
            { id: "admin-comm", group: "Admin views", label: "Commissions & Reconciliation", hint: "/admin/commissions", icon: WalletCards, onSelect: () => go("/admin/commissions") },
            { id: "admin-integrations", group: "Admin views", label: "Integrations & Sync Health", hint: "/admin/integrations", icon: Network, onSelect: () => go("/admin/integrations") },
            { id: "admin-audit", group: "Admin views", label: "Audit Logs", hint: "/admin/audit", icon: Shield, onSelect: () => go("/admin/audit") },
          ]
        : [
            { id: "nav-home", group: "Navigate", label: "Operations Hub", hint: "Home dashboard", icon: LayoutGrid, onSelect: () => go("/") },
            { id: "nav-leads", group: "Navigate", label: "Unified Lead Directory", hint: "HubSpot agency leads", icon: Users, onSelect: () => go("/leads") },
            { id: "nav-client-crm", group: "Navigate", label: "Client CRM", hint: "Zoho records & handoffs", icon: Briefcase, onSelect: () => go("/client-crm") },
            { id: "nav-timeline", group: "Navigate", label: "Aggregation Timeline", hint: "Unified activity feed", icon: TrendingUp, onSelect: () => go("/timeline") },
            { id: "nav-dialer", group: "Navigate", label: "Smart Dialer", hint: "Browser voice calling", icon: Phone, onSelect: () => go("/dialer") },
            { id: "nav-copilot", group: "Navigate", label: "AI Lead Intelligence", hint: "Transcript analysis", icon: Bot, onSelect: () => go("/copilot") },
            { id: "nav-scripts", group: "Navigate", label: "Sales Script Architect", hint: "Call, SMS, email scripts", icon: FilePenLine, onSelect: () => go("/scripts") },
            { id: "nav-calendar", group: "Navigate", label: "Calendar Planner", hint: "Google & Calendly", icon: Calendar, onSelect: () => go("/calendar") },
            { id: "nav-docs", group: "Navigate", label: "Documents & Proposals", hint: "Proposals & PDFs", icon: FileText, onSelect: () => go("/documents") },
            { id: "nav-ops", group: "Navigate", label: "Sales Operations", hint: "Deals, commissions & ClickUp", icon: WalletCards, onSelect: () => go("/operations") },
            { id: "nav-time", group: "Navigate", label: "Time Audit", hint: "Tracked time & billing", icon: Clock3, onSelect: () => go("/time-audit") },
            { id: "nav-integrations", group: "Navigate", label: "Integrations Hub", hint: "CRM connections", icon: Network, onSelect: () => go("/integrations") },
            ...(isAdmin
              ? [{ id: "nav-admin", group: "Navigate", label: "Admin Console", hint: "Company control plane", icon: Shield, onSelect: () => go("/admin") }]
              : []),
          ];

    const clientItems: PaletteItem[] =
      mode === "agent" && onSelectClient
        ? clientAccounts.map((account) => ({
            id: `client-${account.id}`,
            group: "Switch active client",
            label: account.name,
            hint: account.brandName !== account.name ? account.brandName : "Client workspace",
            keywords: `${account.name} ${account.brandName} client switch`,
            active: account.id === activeClientId,
            icon: Building2,
            onSelect: () => {
              onClose();
              void onSelectClient(account.id);
            },
          }))
        : [];

    const appearanceItems: PaletteItem[] = [
      {
        id: "action-toggle-theme",
        group: "Appearance",
        label: isDark ? "Switch to Light Mode" : "Switch to Dark Mode",
        hint: isDark ? "Swiss Minimalist Light" : "Linear Obsidian Dark",
        keywords: "theme dark light mode appearance color",
        icon: isDark ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
    ];

    return [...clientItems, ...routeItems, ...appearanceItems];
  }, [activeClientId, clientAccounts, isAdmin, isDark, mode, onClose, onSelectClient, router, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.label} ${item.hint ?? ""} ${item.group} ${item.keywords ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [items, query]);

  const safeIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (event.key === "Enter" && filtered[safeIndex]) {
        event.preventDefault();
        filtered[safeIndex].onSelect();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, onClose, open, safeIndex]);

  if (!open) return null;

  const grouped = filtered.reduce<Array<{ group: string; items: Array<{ item: PaletteItem; index: number }> }>>(
    (acc, item, index) => {
      const existing = acc.find((entry) => entry.group === item.group);
      if (existing) existing.items.push({ item, index });
      else acc.push({ group: item.group, items: [{ item, index }] });
      return acc;
    },
    [],
  );

  return (
    <div
      className="dashboard-overlay flex items-start justify-center px-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        onClick={(e) => e.stopPropagation()}
        className="animate-palette-in w-full max-w-lg overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#606673]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to a view or switch client account…"
            className="w-full bg-transparent text-[13.5px] text-[#0D0E11] placeholder:text-[#9CA3AF] outline-none"
          />
          <kbd className="rounded border border-[#E5E7EB] bg-[#F7F8F9] px-1.5 py-0.5 font-mono text-[10px] text-[#606673]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-1.5">
          {grouped.length ? (
            grouped.map((section) => (
              <div key={section.group} className="mb-1.5 last:mb-0">
                <p className="px-2.5 py-1 text-[10.5px] font-medium text-[#868C98]">
                  {section.group}
                </p>
                {section.items.map(({ item, index }) => {
                  const Icon = item.icon;
                  const selected = index === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => item.onSelect()}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#F2F4F7] text-[#0D0E11]"
                          : "text-[#374151] hover:bg-[#F7F8F9]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            selected ? "text-[#4F46E5]" : "text-[#6E7485]"
                          }`}
                        />
                        <span className="truncate font-medium">{item.label}</span>
                        {item.hint && (
                          <span className="hidden truncate text-[11.5px] text-[#868C98] sm:inline">
                            {item.hint}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0">
                        {item.active ? (
                          <Check className="h-3.5 w-3.5 text-[#4F46E5]" />
                        ) : selected ? (
                          <ArrowRight className="h-3.5 w-3.5 text-[#868C98]" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          ) : (
            <p className="py-10 text-center text-[13px] text-[#6E7485]">
              No matching views or client accounts.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2 text-[11px] text-[#6E7485]">
          <span>↑↓ Navigate · ↵ Open</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
