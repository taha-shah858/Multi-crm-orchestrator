"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";

export default function ClientAccountSwitcher() {
  const { activeClientAccount, clientAccounts, selectClientAccount, isClientAccountReady } = useClientAccount();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2 rounded-lg border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/15">
        <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
        <span className="hidden text-[11px] font-semibold text-blue-800 xl:inline">Client</span>
        <select
          aria-label="Active client account"
          value={activeClientAccount.id}
          disabled={!isClientAccountReady || !clientAccounts.length}
          onChange={(event) => {
            setError(null);
            void selectClientAccount(event.target.value).catch((reason) =>
              setError(reason instanceof Error ? reason.message : "Client selection failed."),
            );
          }}
          className="max-w-36 sm:max-w-48 truncate bg-transparent text-xs font-semibold text-slate-900 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        >
          {!clientAccounts.length && (
            <option value="">{isClientAccountReady ? "No assigned client" : "Loading…"}</option>
          )}
          {clientAccounts.map((clientAccount) => (
            <option key={clientAccount.id} value={clientAccount.id}>
              {clientAccount.name}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <span role="alert" className="hidden text-xs font-medium text-rose-700 2xl:inline">
          {error}
        </span>
      )}
    </div>
  );
}
