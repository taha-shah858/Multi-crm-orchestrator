"use client";

import { useMemo, useState } from "react";
import { Archive, CheckCircle2, Edit3, Package, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { AdminDashboardData } from "@/lib/admin/admin-types";
import { StatusBadge, UI } from "@/components/ui/DesignSystem";

type ProductRow = AdminDashboardData["products"][number];

const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(cents / 100);

export function AdminProductsView({
  dashboard,
  canManage,
  mutate,
}: {
  dashboard: AdminDashboardData;
  canManage: boolean;
  mutate: (
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body: Record<string, unknown>,
    successMessage: string,
  ) => Promise<boolean>;
}) {
  const [filterClientId, setFilterClientId] = useState<string>("ALL");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    clientAccountId: dashboard.clients[0]?.id ?? "",
    name: "",
    sku: "",
    category: "",
    unitPrice: "",
    currency: "USD",
    defaultCommissionRate: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const visibleProducts = useMemo(
    () =>
      (dashboard.products ?? []).filter((product) => {
        if (filterClientId !== "ALL" && product.clientAccountId !== filterClientId) return false;
        if (!showArchived && !product.isActive) return false;
        return true;
      }),
    [dashboard.products, filterClientId, showArchived],
  );

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetClientId = form.clientAccountId || dashboard.clients[0]?.id || "";
    if (!targetClientId) return;
    setSaving(true);
    const ok = await mutate(
      "/api/admin/products",
      "POST",
      {
        clientAccountId: targetClientId,
        name: form.name,
        sku: form.sku || null,
        category: form.category || null,
        unitPrice: Number(form.unitPrice || 0),
        currency: form.currency || "USD",
        defaultCommissionRate:
          form.defaultCommissionRate.trim() === "" ? null : Number(form.defaultCommissionRate),
        description: form.description || null,
      },
      `Added product "${form.name}".`,
    );
    if (ok) {
      setForm((prev) => ({
        ...prev,
        name: "",
        sku: "",
        category: "",
        unitPrice: "",
        defaultCommissionRate: "",
        description: "",
      }));
    }
    setSaving(false);
  };

  const toggleActive = async (product: ProductRow) => {
    await mutate(
      `/api/admin/products/${product.id}`,
      "PATCH",
      { isActive: !product.isActive },
      product.isActive ? `Archived "${product.name}".` : `Reactivated "${product.name}".`,
    );
  };

  const handleDelete = async (product: ProductRow) => {
    setDeletingId(product.id);
    try {
      const ok = await mutate(
        `/api/admin/products/${product.id}`,
        "DELETE",
        {},
        `Deleted product "${product.name}".`,
      );
      if (ok) {
        setConfirmDeleteId(null);
        if (editing?.id === product.id) setEditing(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-8">
        <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#4B5162]" />
            <div>
              <h2 className="text-[13px] font-semibold text-[#0D0E11]">Client product catalog</h2>
              <p className="text-[11.5px] text-[#606673]">
                {visibleProducts.length} product{visibleProducts.length === 1 ? "" : "s"} shown
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by client account"
              value={filterClientId}
              onChange={(event) => setFilterClientId(event.target.value)}
              className={`${UI.inputCompact} w-48`}
            >
              <option value="ALL">All client accounts</option>
              {dashboard.clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] text-[#4B5162]">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => setShowArchived(event.target.checked)}
              />
              Show archived
            </label>
          </div>
        </div>

        {visibleProducts.length === 0 ? (
          <p className="px-4 py-10 text-center text-[12.5px] text-[#606673]">
            No products match this filter. Add a product for a client account on the right.
          </p>
        ) : (
          <div className="divide-y divide-[#F1F3F5]">
            {visibleProducts.map((product) => (
              <div
                key={product.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-[#0D0E11]">{product.name}</p>
                    {product.sku && (
                      <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10.5px] font-mono text-[#4B5162]">
                        {product.sku}
                      </span>
                    )}
                    {product.category && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-medium text-blue-700">
                        {product.category}
                      </span>
                    )}
                    <StatusBadge
                      tone={product.isActive ? "success" : "neutral"}
                      label={product.isActive ? "ACTIVE" : "ARCHIVED"}
                    />
                  </div>
                  <p className="text-[11.5px] text-[#606673]">
                    {product.clientAccount.name} ·{" "}
                    <strong className="font-semibold text-[#0D0E11]">
                      {money(product.unitPriceCents, product.currency)}
                    </strong>
                    {" · "}
                    Default commission:{" "}
                    {product.defaultCommissionRate == null
                      ? "Inherits agent/client default"
                      : `${product.defaultCommissionRate}%`}
                    {product._count.dealProducts > 0
                      ? ` · ${product._count.dealProducts} deal line${product._count.dealProducts === 1 ? "" : "s"}`
                      : ""}
                  </p>
                  {product.description && (
                    <p className="line-clamp-1 text-[11.5px] text-[#606673]">{product.description}</p>
                  )}
                </div>

                {canManage && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    {confirmDeleteId === product.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => void handleDelete(product)}
                          className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#DC2626] px-2.5 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingId === product.id ? "Deleting..." : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className={UI.btnSecondary}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditing(product)}
                          className={UI.btnSecondary}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(product)}
                          className={UI.btnSecondary}
                          title={product.isActive ? "Archive product" : "Reactivate product"}
                        >
                          {product.isActive ? (
                            <>
                              <Archive className="h-3.5 w-3.5" />
                              Archive
                            </>
                          ) : (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restore
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#606673] transition-colors hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                          title={
                            product._count.dealProducts > 0
                              ? "Delete product (existing deal line snapshots are preserved)"
                              : "Delete product"
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-4 self-start">
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
          <Plus className="h-4 w-4 text-[#4B5162]" />
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">
            {canManage ? "Add client product" : "Product governance"}
          </h2>
        </div>

        {canManage ? (
          <form onSubmit={handleCreate} className="space-y-3 p-4">
            <label className="block space-y-1">
              <span className={UI.label}>Client account</span>
              <select
                required
                value={form.clientAccountId || dashboard.clients[0]?.id || ""}
                onChange={(event) => setForm({ ...form, clientAccountId: event.target.value })}
                className={UI.input}
              >
                {dashboard.clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className={UI.label}>Product / service name</span>
              <input
                required
                placeholder="e.g. Growth Retainer"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                className={UI.input}
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className={UI.label}>SKU (optional)</span>
                <input
                  placeholder="e.g. RET-001"
                  value={form.sku}
                  onChange={(event) => setForm({ ...form, sku: event.target.value })}
                  className={UI.input}
                />
              </label>
              <label className="block space-y-1">
                <span className={UI.label}>Category (optional)</span>
                <input
                  placeholder="e.g. Retainer"
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  className={UI.input}
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="col-span-2 block space-y-1">
                <span className={UI.label}>Unit price</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder="2500.00"
                  value={form.unitPrice}
                  onChange={(event) => setForm({ ...form, unitPrice: event.target.value })}
                  className={UI.input}
                />
              </label>
              <label className="block space-y-1">
                <span className={UI.label}>Currency</span>
                <input
                  maxLength={3}
                  value={form.currency}
                  onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
                  className={UI.input}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className={UI.label}>Default commission % (optional)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                placeholder="Leave blank to inherit agent/client default"
                value={form.defaultCommissionRate}
                onChange={(event) => setForm({ ...form, defaultCommissionRate: event.target.value })}
                className={UI.input}
              />
            </label>

            <label className="block space-y-1">
              <span className={UI.label}>Description (optional)</span>
              <textarea
                rows={2}
                placeholder="Short scope or package notes..."
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                className={UI.input}
              />
            </label>

            <button type="submit" disabled={saving || dashboard.clients.length === 0} className={`${UI.btnPrimary} w-full justify-center`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Add product"}
            </button>
          </form>
        ) : (
          <p className="p-4 text-[12px] text-[#606673]">
            Only Administrators can add or edit client products.
          </p>
        )}
      </section>

      {editing && (
        <EditProductModal
          product={editing}
          mutate={mutate}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function EditProductModal({
  product,
  mutate,
  onClose,
}: {
  product: ProductRow;
  mutate: (
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body: Record<string, unknown>,
    successMessage: string,
  ) => Promise<boolean>;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: product.name,
    sku: product.sku ?? "",
    category: product.category ?? "",
    unitPrice: (product.unitPriceCents / 100).toFixed(2),
    currency: product.currency,
    defaultCommissionRate:
      product.defaultCommissionRate == null ? "" : String(product.defaultCommissionRate),
    description: product.description ?? "",
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const ok = await mutate(
      `/api/admin/products/${product.id}`,
      "PATCH",
      {
        name: form.name,
        sku: form.sku || null,
        category: form.category || null,
        unitPrice: Number(form.unitPrice),
        currency: form.currency || "USD",
        defaultCommissionRate:
          form.defaultCommissionRate.trim() === "" ? null : Number(form.defaultCommissionRate),
        description: form.description || null,
      },
      `Updated product "${form.name}".`,
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div className="dashboard-overlay z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
          <div>
            <h3 className="text-[14px] font-semibold text-[#0D0E11]">Edit product</h3>
            <p className="text-[11.5px] text-[#606673]">{product.clientAccount.name}</p>
          </div>
          <button type="button" onClick={onClose} className="text-[#606673] hover:text-[#0D0E11]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <label className="block space-y-1">
            <span className={UI.label}>Product name</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={UI.input} />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className={UI.label}>SKU</span>
              <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className={UI.input} />
            </label>
            <label className="block space-y-1">
              <span className={UI.label}>Category</span>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={UI.input} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <label className="col-span-2 block space-y-1">
              <span className={UI.label}>Unit price</span>
              <input type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className={UI.input} />
            </label>
            <label className="block space-y-1">
              <span className={UI.label}>Currency</span>
              <input maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} className={UI.input} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className={UI.label}>Default commission %</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              placeholder="Inherit agent/client default"
              value={form.defaultCommissionRate}
              onChange={(e) => setForm({ ...form, defaultCommissionRate: e.target.value })}
              className={UI.input}
            />
          </label>
          <label className="block space-y-1">
            <span className={UI.label}>Description</span>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={UI.input} />
          </label>
          <div className="flex justify-end gap-2 border-t border-[#E5E7EB] pt-3">
            <button type="button" onClick={onClose} className={UI.btnSecondary}>Cancel</button>
            <button type="submit" disabled={saving} className={UI.btnPrimary}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
