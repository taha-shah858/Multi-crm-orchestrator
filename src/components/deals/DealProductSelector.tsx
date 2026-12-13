"use client";

import { useState } from "react";
import { Package, Plus, Trash2 } from "lucide-react";

export interface CatalogProductOption {
  id: string;
  name: string;
  sku: string | null;
  unitPriceCents: number;
  currency: string;
  effectiveCommissionRate: number;
}

export interface SelectedDealProductLine {
  productId: string;
  quantity: number;
  unitPrice: string;
}

const fmtMoney = (amount: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

export function computeProductLinesTotals(
  catalog: CatalogProductOption[],
  lines: SelectedDealProductLine[],
) {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  let totalAmount = 0;
  let totalCommission = 0;
  for (const line of lines) {
    const product = byId.get(line.productId);
    const price = Number(line.unitPrice);
    const qty = Math.max(1, Math.floor(line.quantity || 1));
    if (!Number.isFinite(price) || price < 0) continue;
    const lineTotal = price * qty;
    totalAmount += lineTotal;
    const rate = product?.effectiveCommissionRate ?? 10;
    totalCommission += (lineTotal * rate) / 100;
  }
  return {
    totalAmount: Number(totalAmount.toFixed(2)),
    totalCommission: Number(totalCommission.toFixed(2)),
  };
}

export function DealProductSelector({
  catalog,
  lines,
  onChange,
  compact = false,
}: {
  catalog: CatalogProductOption[];
  lines: SelectedDealProductLine[];
  onChange: (nextLines: SelectedDealProductLine[]) => void;
  compact?: boolean;
}) {
  const [selectedId, setSelectedId] = useState("");
  const byId = new Map(catalog.map((p) => [p.id, p]));

  const addProduct = () => {
    const id = selectedId || catalog[0]?.id;
    if (!id) return;
    const product = byId.get(id);
    if (!product) return;
    const existingIndex = lines.findIndex((line) => line.productId === id);
    if (existingIndex >= 0) {
      const updated = lines.map((line, idx) =>
        idx === existingIndex ? { ...line, quantity: line.quantity + 1 } : line,
      );
      onChange(updated);
    } else {
      onChange([
        ...lines,
        {
          productId: product.id,
          quantity: 1,
          unitPrice: (product.unitPriceCents / 100).toFixed(2),
        },
      ]);
    }
    setSelectedId("");
  };

  const updateLine = (index: number, patch: Partial<SelectedDealProductLine>) => {
    onChange(lines.map((line, idx) => (idx === index ? { ...line, ...patch } : line)));
  };

  const removeLine = (index: number) => {
    onChange(lines.filter((_, idx) => idx !== index));
  };

  const totals = computeProductLinesTotals(catalog, lines);

  if (catalog.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-[11.5px] text-slate-500 flex items-center gap-2">
        <Package className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>No client products configured yet — enter a custom deal amount below.</span>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border border-slate-200 bg-slate-50/70 ${compact ? "p-2.5 space-y-2" : "p-3 space-y-2.5"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Package className="h-3.5 w-3.5 text-blue-600" />
          Products ({lines.length})
        </span>
        {lines.length > 0 && (
          <span className="text-[11px] text-slate-600 tabular-nums">
            Total <strong className="text-slate-900">{fmtMoney(totals.totalAmount)}</strong> · Est. commission{" "}
            <strong className="text-emerald-700">{fmtMoney(totals.totalCommission)}</strong>
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <select
          aria-label="Choose product to add"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
        >
          <option value="">Select a product to add…</option>
          {catalog.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
              {product.sku ? ` (${product.sku})` : ""} — {fmtMoney(product.unitPriceCents / 100, product.currency)} · {product.effectiveCommissionRate}% comm
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={addProduct}
          disabled={!selectedId && catalog.length === 0}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {lines.length > 0 && (
        <div className="space-y-1.5">
          {lines.map((line, index) => {
            const product = byId.get(line.productId);
            const unitNum = Number(line.unitPrice) || 0;
            const qty = Math.max(1, line.quantity || 1);
            const rate = product?.effectiveCommissionRate ?? 10;
            const lineSubtotal = unitNum * qty;
            return (
              <div
                key={`${line.productId}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">
                    {product?.name ?? "Product"}
                    {product?.sku ? <span className="ml-1 font-mono text-[10.5px] text-slate-400">({product.sku})</span> : null}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {rate}% comm · Line {fmtMoney(lineSubtotal, product?.currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="flex items-center gap-1 text-[11px] text-slate-500">
                    Qty
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(index, { quantity: Math.max(1, parseInt(e.target.value || "1", 10) || 1) })
                      }
                      className="w-14 rounded border border-slate-300 px-1.5 py-1 text-xs text-slate-900 tabular-nums"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-500">
                    Price
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(index, { unitPrice: e.target.value })}
                      className="w-24 rounded border border-slate-300 px-1.5 py-1 text-xs text-slate-900 tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeLine(index)}
                    aria-label="Remove product"
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
