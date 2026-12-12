"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";

export default function ClientAccountSwitcher() {
  const { activeClientAccount, clientAccounts, selectClientAccount, isClientAccountReady } = useClientAccount();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-1.5 rounded-[7px] border border-[#E5E7EB] bg-[#F7F8F9] px-2.5 py-1 text-[12px] font-medium text-[#0D0E11] transition-colors hover:border-[#D1D5DB] focus-within:border-[#4F46E5] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#4F46E5]/15">
        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" aria-hidden="true" />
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
          className="max-w-36 sm:max-w-44 truncate bg-transparent text-[12px] font-medium text-[#0D0E11] outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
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
        <span role="alert" className="hidden text-[11px] font-medium text-rose-700 2xl:inline">
          {error}
        </span>
      )}
    </div>
  );
}
