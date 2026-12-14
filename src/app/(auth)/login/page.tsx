"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, UserRound } from "lucide-react";
import BrandIcon from "@/components/ui/BrandIcon";
import { PasswordInput } from "@/components/ui/password-input";
import { workspaceHomeForRole, type WorkspaceRole } from "@/lib/auth/roles";
import type { AuthenticatedUser } from "@/lib/models/canonical";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="relative flex min-h-screen items-center justify-center bg-slate-100 p-4">
          <div className="text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="mt-2 text-xs text-slate-500 font-sans">Loading authentication…</p>
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const queryEmail = searchParams.get("email") || "";
  const queryRole = (searchParams.get("role") as WorkspaceRole) || "";
  const isVerified = searchParams.get("verified") === "true";
  const googleError = searchParams.get("google_error");

  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>(queryRole === "AGENT" ? "AGENT" : "ADMIN");
  const [email, setEmail] = useState(queryEmail);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(googleError);
  const [verifiedNotice] = useState<string | null>(
    searchParams.get("invited") === "true"
      ? "Invitation accepted. Sign in with your invited email and new password. Your administrator will assign your client accounts."
      : isVerified ? "Account verified successfully! Please enter your password to sign in and start working." : null
  );


  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!workspaceRole) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, workspaceRole }),
      });
      const payload = await response.json().catch(() => null) as { success?: boolean; user?: AuthenticatedUser; error?: { message?: string } } | null;
      if (!response.ok || !payload?.success || !payload.user) throw new Error(payload?.error?.message ?? "Sign in failed.");
      router.replace(workspaceHomeForRole(payload.user.role));
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign in failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const inputCls = "w-full rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 text-[13.5px] text-[#0D0E11] placeholder:text-[#9CA3AF] transition focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15";
  const labelCls = "block text-[12px] font-medium text-[#4B5162] mb-1";

  return (
    <div className="w-full max-w-[390px] px-4 py-6">
      <div className="w-full rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-4">

        {/* Brand header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] px-2.5 py-1">
            <BrandIcon size={16} />
            <span className="text-[11px] font-semibold tracking-tight text-[#0D0E11]">Multi-CRM Orchestrator</span>
          </div>
          <h1 className="text-[19px] font-semibold tracking-[-0.025em] text-[#0D0E11]">Sign in to your account</h1>
        </div>

        {verifiedNotice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <p role="status" className="text-xs text-emerald-800 leading-relaxed">{verifiedNotice}</p>
          </div>
        )}

        {/* Role segmented switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Workspace role">
          <button
            type="button"
            role="tab"
            aria-selected={workspaceRole === "ADMIN"}
            onClick={() => { setWorkspaceRole("ADMIN"); setError(null); }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition cursor-pointer ${
              workspaceRole === "ADMIN" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Admin / Manager
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceRole === "AGENT"}
            onClick={() => { setWorkspaceRole("AGENT"); setError(null); }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition cursor-pointer ${
              workspaceRole === "AGENT" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserRound className="h-3.5 w-3.5" />
            Sales Agent
          </button>
        </div>

        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <label className={labelCls}>Email</label>
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="you@company.com" className={inputCls} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-[12px] font-medium text-[#4B5162]">
                Password
              </label>
              <Link
                href={email.trim() ? `/forgot-password?email=${encodeURIComponent(email.trim())}` : "/forgot-password"}
                className="text-[12px] font-medium text-[#0D0E11] underline underline-offset-2 hover:text-[#4B5162]"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </div>

          {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">{error}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-[7px] bg-[#0D0E11] hover:bg-[#23262F] px-4 py-2 text-[13.5px] font-medium text-white transition-colors disabled:opacity-45 cursor-pointer"
          >
            <span>{isLoading ? "Signing in…" : "Sign in"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="relative flex items-center">
          <div className="grow border-t border-slate-200" />
          <span className="mx-3 shrink text-xs text-slate-400">or</span>
          <div className="grow border-t border-slate-200" />
        </div>

        <a
          href={`/api/auth/google/start?flow=login&role=${encodeURIComponent(workspaceRole)}`}
          className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xs transition-colors"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1Z" />
            <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z" />
          </svg>
          <span>Continue with Google</span>
        </a>

        <p className="text-center text-[12px] text-[#606673]">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-[#4F46E5] hover:text-[#4338CA] hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
