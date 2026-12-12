"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck, AlertTriangle } from "lucide-react";
import { PASSWORD_REQUIREMENTS } from "@/lib/auth/credential-policy";
import BrandIcon from "@/components/ui/BrandIcon";
import { PasswordInput } from "@/components/ui/password-input";
import { workspaceRoleForUserRole } from "@/lib/auth/roles";
import type { AuthenticatedUser } from "@/lib/models/canonical";

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7F8F9] p-4">
          <div className="text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#0D0E11] border-t-transparent" />
            <p className="mt-2 text-xs text-[#606673] font-sans">Loading invitation…</p>
          </div>
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(Boolean(token));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    token ? null : "No invitation token provided in the link.",
  );

  const [invitationInfo, setInvitationInfo] = useState<{
    email: string;
    role: string;
    organizationName: string;
  } | null>(null);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (!token) {
      return;
    }

    const verifyToken = async () => {
      try {
        const response = await fetch(
          `/api/members/accept-invite?token=${encodeURIComponent(token)}`,
        );
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.success) {
          throw new Error(data?.error?.message || "Invalid or expired invitation link.");
        }
        setInvitationInfo(data.invitation);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load invitation.");
      } finally {
        setLoading(false);
      }
    };

    void verifyToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/members/accept-invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });

      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        user?: AuthenticatedUser;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.success || !payload.user) {
        throw new Error(payload?.error?.message ?? "Failed to accept invitation.");
      }

      router.replace(`/login?role=${workspaceRoleForUserRole(payload.user.role)}&invited=true`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 text-[13px] text-[#0D0E11] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 font-sans";
  const labelCls = "block text-[12px] font-medium text-[#4B5162] mb-1 font-sans";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F9] p-4">
      <div className="w-full max-w-md space-y-5 rounded-[12px] border border-[#E5E7EB] bg-white p-7">
        {/* Brand Header */}
        <div className="space-y-1.5 text-center">
          <div className="inline-flex items-center gap-2 rounded-[7px] border border-[#E5E7EB] bg-[#F7F8F9] px-2.5 py-1">
            <BrandIcon size={15} />
            <span className="text-[11px] font-semibold tracking-wide text-[#0D0E11]">
              Multi-CRM Orchestrator
            </span>
          </div>
          <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#0D0E11]">
            Accept workspace invitation
          </h1>
        </div>

        {loading && (
          <div className="space-y-3 py-10 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#0D0E11] border-t-transparent" />
            <p className="text-xs text-[#606673] font-sans">Verifying invitation credentials…</p>
          </div>
        )}

        {!loading && error && !invitationInfo && (
          <div className="space-y-3 rounded-[10px] border border-rose-200 bg-rose-50 p-5 text-center">
            <AlertTriangle className="mx-auto h-7 w-7 text-rose-600" />
            <h2 className="text-[13.5px] font-semibold text-rose-900 font-sans">
              Invalid invitation
            </h2>
            <p className="text-[12.5px] leading-relaxed text-rose-700 font-sans">{error}</p>
            <div className="pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#4F46E5] hover:underline"
              >
                Go to sign in &rarr;
              </Link>
            </div>
          </div>
        )}

        {!loading && invitationInfo && (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-[9px] border border-[#C7D2FE] bg-[#EEF2FF]/60 p-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                <h2 className="text-[13.5px] font-semibold text-[#0D0E11] font-sans">
                  Join {invitationInfo.organizationName}
                </h2>
              </div>
              <p className="text-[12px] text-[#4B5162] font-sans">
                You have been invited as{" "}
                <span className="font-semibold text-[#0D0E11]">
                  {invitationInfo.role === "ADMIN"
                    ? "Company Administrator"
                    : invitationInfo.role === "MANAGER"
                    ? "Manager"
                    : "Sales Agent"}
                </span>{" "}
                for <span className="font-medium text-[#0D0E11]">{invitationInfo.email}</span>.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700 font-sans"
              >
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <p className="text-[12px] text-[#606673]">
                After accepting, sign in with your invited email and new password. Your administrator will assign your client accounts.
              </p>
              <div>
                <label className={labelCls}>Your full name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Taylor (letters and spaces only)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="space-y-3">
                <PasswordInput
                  label="Create password"
                  required
                  autoComplete="new-password"
                  placeholder="At least 7 chars, uppercase, number & symbol"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <PasswordInput
                  label="Confirm password"
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F7F8F9] p-3 text-[11.5px] leading-relaxed text-[#606673] font-sans">
                <span className="font-medium text-[#0D0E11]">Security policy:</span>{" "}
                {PASSWORD_REQUIREMENTS}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-[7px] bg-[#0D0E11] hover:bg-[#23262F] px-4 py-2.5 text-[13px] font-medium text-white transition-colors disabled:opacity-45 cursor-pointer"
              >
                <span>{submitting ? "Activating account…" : "Accept invite & activate"}</span>
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </form>

            <div className="border-t border-[#E5E7EB] pt-3 text-center">
              <Link
                href="/login"
                className="text-[12px] font-medium text-[#4F46E5] hover:underline transition-colors"
              >
                Already registered? Sign in instead
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
