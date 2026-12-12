"use client";

import { Suspense, useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Mail, ShieldCheck, UserRound } from "lucide-react";
import BrandIcon from "@/components/ui/BrandIcon";
import { PasswordInput } from "@/components/ui/password-input";
import type { WorkspaceRole } from "@/lib/auth/roles";

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="relative flex min-h-screen items-center justify-center bg-slate-100 p-4">
          <div className="text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="mt-2 text-xs text-slate-500 font-sans">Loading signup…</p>
          </div>
        </div>
      }
    >
      <SignupContent />
    </Suspense>
  );
}

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole: WorkspaceRole = searchParams.get("role") === "AGENT" ? "AGENT" : "ADMIN";
  const initialGoogleError = searchParams.get("google_error");
  const isGoogleComplete = searchParams.get("google_complete") === "1";
  const [accountType, setAccountType] = useState<WorkspaceRole>(initialRole);
  const [googlePendingEmail, setGooglePendingEmail] = useState<string | null>(null);
  const [loadingGooglePending, setLoadingGooglePending] = useState(isGoogleComplete);
  const [formData, setFormData] = useState({
    workspace: "",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialGoogleError);

  useEffect(() => {
    if (!isGoogleComplete) return;
    let cancelled = false;
    setLoadingGooglePending(true);
    fetch("/api/auth/google/complete-signup", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          pending?: { email: string; name: string; workspace: string };
          error?: { message?: string };
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.success || !data.pending) {
          setError(data?.error?.message || "Your Google sign-up session expired. Please continue with Google again.");
          setGooglePendingEmail(null);
          return;
        }
        setGooglePendingEmail(data.pending.email);
        setFormData((prev) => ({
          ...prev,
          workspace: data.pending?.workspace || prev.workspace,
          name: data.pending?.name || prev.name,
        }));
      })
      .catch(() => {
        if (!cancelled) setError("Could not load your Google sign-up session. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoadingGooglePending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isGoogleComplete]);

  const sanitizeTextOnly = (value: string) => value.replace(/[^a-zA-Z\s]/g, "");

  const handleGoogleCompleteSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[a-zA-Z\s]{2,100}$/.test(formData.workspace.trim())) {
      setError("Workspace title must only contain letters and spaces (at least 2 characters).");
      return;
    }
    if (!/^[a-zA-Z\s]{2,50}$/.test(formData.name.trim())) {
      setError("Administrator name must only contain letters and spaces (at least 2 characters).");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/google/complete-signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workspace: formData.workspace,
          name: formData.name,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        error?: { message?: string };
      } | null;
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Workspace provisioning failed.");
      }
      router.replace("/admin");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Workspace provisioning failed.");
    } finally {
      setIsLoading(false);
    }
  };
  const [notice, setNotice] = useState<string | null>(null);

  // OTP Verification state
  const [pendingVerification, setPendingVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resending, setResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes in seconds
  const [isVerifiedSuccess, setIsVerifiedSuccess] = useState(false);

  const otpInputsRef = useRef<(HTMLInputElement | null)[]>([]);

  // Timer countdown
  useEffect(() => {
    if (!pendingVerification || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [pendingVerification, timeLeft]);

  // Focus first OTP input when screen transitions
  useEffect(() => {
    if (pendingVerification) {
      setTimeout(() => otpInputsRef.current[0]?.focus(), 150);
    }
  }, [pendingVerification]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const handleSignupSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (accountType !== "ADMIN") return;
    if (!/^[a-zA-Z\s]{2,100}$/.test(formData.workspace.trim())) {
      setError("Workspace title must only contain letters and spaces (at least 2 characters).");
      return;
    }
    if (!/^[a-zA-Z\s]{2,50}$/.test(formData.name.trim())) {
      setError("Administrator name must only contain letters and spaces (at least 2 characters).");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountType,
          workspace: formData.workspace,
          name: formData.name || undefined,
          email: formData.email,
          password: formData.password,
        }),
      });

      const payload = await response.json().catch(() => null) as {
        success?: boolean;
        requiresVerification?: boolean;
        email?: string;
        message?: string;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Workspace provisioning failed.");
      }

      if (payload.requiresVerification) {
        setPendingVerification(true);
        setVerificationEmail(payload.email || formData.email);
        setTimeLeft(600);
        setNotice(payload.message || "A 6-digit verification code has been dispatched to your email address.");
      } else {
        router.replace("/admin");
        router.refresh();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Workspace provisioning failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, "");
    if (!cleaned) {
      const newDigits = [...otpDigits];
      newDigits[index] = "";
      setOtpDigits(newDigits);
      return;
    }

    // Single digit or paste
    if (cleaned.length === 1) {
      const newDigits = [...otpDigits];
      newDigits[index] = cleaned;
      setOtpDigits(newDigits);
      if (index < 5) {
        otpInputsRef.current[index + 1]?.focus();
      }
    } else if (cleaned.length >= 6) {
      // User pasted full code
      const pasted = cleaned.slice(0, 6).split("");
      setOtpDigits(pasted);
      otpInputsRef.current[5]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text/plain").replace(/[^0-9]/g, "").slice(0, 6);
    if (!pasted) return;

    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pasted[i] || "";
    }
    setOtpDigits(newDigits);
    const nextIdx = Math.min(pasted.length, 5);
    otpInputsRef.current[nextIdx]?.focus();
  };

  const handleVerifyOtp = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    const otp = otpDigits.join("");
    if (otp.length !== 6) {
      setError("Please enter all 6 digits of the verification code.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: verificationEmail,
          otp,
        }),
      });

      const payload = await response.json().catch(() => null) as {
        success?: boolean;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Invalid or expired verification code.");
      }

      setIsVerifiedSuccess(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Verification failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resending || timeLeft > 540) return;
    setResending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: verificationEmail }),
      });
      const payload = await response.json().catch(() => null) as {
        success?: boolean;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Failed to resend code.");
      }

      setTimeLeft(600);
      setNotice("A new 6-digit verification code has been dispatched.");
      setOtpDigits(["", "", "", "", "", ""]);
      otpInputsRef.current[0]?.focus();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to resend code.");
    } finally {
      setResending(false);
    }
  };

  const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs transition focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15";
  const labelCls = "block text-xs font-medium text-slate-700 mb-1";

  return (
    <div className="w-full max-w-[460px] px-4 py-6">
      <div className="w-full rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">

        {/* Brand header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            <BrandIcon size={16} />
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-800">Multi-CRM Orchestrator</span>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            {isVerifiedSuccess
              ? "Account activated"
              : pendingVerification
              ? "Verify your email"
              : "Create your workspace"}
          </h1>
        </div>

        {/* ============================================================== */}
        {/* SUCCESS / OTP VERIFICATION / INITIAL SIGNUP SCREENS           */}
        {/* ============================================================== */}
        {isVerifiedSuccess ? (
          <div className="space-y-6 text-center animate-in fade-in duration-300">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 border-2 border-emerald-200 text-emerald-600 shadow-xs">
              <CheckCircle2 className="h-9 w-9 text-emerald-600" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-slate-900 font-sans tracking-tight">
                Account Verified Successfully!
              </h1>
              <p className="text-xs text-slate-600 font-sans leading-relaxed">
                Your email <strong className="text-slate-900">{verificationEmail}</strong> has been confirmed and your enterprise workspace is fully provisioned.
              </p>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-left space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>WORKSPACE READY & ACTIVE</span>
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed font-sans">
                Your credentials have been securely stored. Please proceed to the login page to sign in with your password and start working.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-left text-slate-600 font-sans space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Workspace:</span>
                <span className="font-semibold text-slate-800">{formData.workspace || "Primary Workspace"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Assigned Role:</span>
                <span className="font-semibold text-slate-800">Company Administrator</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Email:</span>
                <span className="font-semibold text-slate-800">{verificationEmail}</span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 pt-1.5">
                <span className="text-slate-500">Status:</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full text-[10px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Verified & Ready
                </span>
              </div>
            </div>

            <Link
              href={`/login?email=${encodeURIComponent(verificationEmail)}&role=ADMIN&verified=true`}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-3.5 text-sm font-bold tracking-wider uppercase text-white shadow-sm transition-colors cursor-pointer"
            >
              <span>GO TO LOGIN & START WORKING</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : pendingVerification ? (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 border border-blue-200 text-blue-600">
                <Mail className="h-6 w-6" />
              </div>
              <h1 className="text-lg font-bold text-slate-900 font-sans">Verify Your Email</h1>
              <p className="text-xs text-slate-600 font-sans leading-relaxed">
                We sent a 6-digit security code to<br />
                <strong className="text-slate-900">{verificationEmail}</strong>
              </p>
            </div>

            {notice && (
              <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 font-sans">
                {notice}
              </p>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-sans">
                {error}
              </p>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-5">
              {/* 6-Cell Verification Code Input */}
              <div>
                <label className="block text-center text-xs font-semibold uppercase tracking-wider text-slate-700 mb-3 font-sans">
                  Enter 6-Digit Code
                </label>
                <div className="flex justify-between gap-2">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { otpInputsRef.current[idx] = el; }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="h-13 w-12 text-center text-xl font-bold font-mono text-slate-900 border border-slate-300 rounded-lg bg-white shadow-2xs focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none transition-all"
                    />
                  ))}
                </div>
              </div>

              {/* Countdown & Resend */}
              <div className="flex items-center justify-between text-xs font-sans text-slate-500 px-1">
                <span className={timeLeft === 0 ? "text-red-600 font-semibold" : ""}>
                  Expires in: <strong className="font-mono text-slate-700">{formatTimer(timeLeft)}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending || timeLeft > 540}
                  className="font-medium text-blue-600 hover:text-blue-700 disabled:opacity-40 disabled:hover:text-blue-600 cursor-pointer transition-colors"
                >
                  {resending ? "Sending…" : "Resend code"}
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading || otpDigits.join("").length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{isLoading ? "VERIFYING & PROVISIONING…" : "VERIFY & ACTIVATE WORKSPACE"}</span>
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </form>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setPendingVerification(false);
                  setError(null);
                  setNotice(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" /> Back to edit registration details
              </button>
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* INITIAL SIGNUP FORM                                            */
          /* ============================================================== */
          <>
            {/* Role segmented switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Signup role">
              <button
                type="button"
                role="tab"
                aria-selected={accountType === "ADMIN"}
                onClick={() => { setAccountType("ADMIN"); setError(null); }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition cursor-pointer ${
                  accountType === "ADMIN" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Company Admin
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={accountType === "AGENT"}
                onClick={() => { setAccountType("AGENT"); setError(null); }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition cursor-pointer ${
                  accountType === "AGENT" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                Sales Agent
              </button>
            </div>

            {accountType === "AGENT" && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                <UserRound className="mx-auto h-6 w-6 text-blue-600" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Sales Agent access</h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Agent accounts are invited by your company Administrator. Ask your Administrator for an invitation link to set up your account.
                  </p>
                </div>
                <Link href="/login?role=AGENT" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition">
                  Go to sign in <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {accountType === "ADMIN" && (isGoogleComplete && (loadingGooglePending || googlePendingEmail)) ? (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <Building2 className="mx-auto h-6 w-6 text-violet-500" />
                  <h1 className="text-lg font-bold text-slate-900 font-sans">Complete your workspace</h1>
                  <p className="text-xs text-slate-500 font-sans">Confirm your workspace title and administrator name</p>
                </div>

                {loadingGooglePending ? (
                  <p className="py-6 text-center text-xs text-slate-500">Loading Google account details…</p>
                ) : (
                  <form onSubmit={handleGoogleCompleteSubmit} className="space-y-4">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="truncate">Verified with Google: <strong>{googlePendingEmail}</strong></span>
                    </div>

                    <div>
                      <label className={labelCls}>Workspace title</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Acme Sales Corp"
                        value={formData.workspace}
                        onChange={(e) => setFormData({ ...formData, workspace: sanitizeTextOnly(e.target.value) })}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>Administrator Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Taha"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: sanitizeTextOnly(e.target.value) })}
                        className={inputCls}
                      />
                    </div>

                    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-sans">{error}</p>}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span>{isLoading ? "CREATING WORKSPACE…" : "CREATE WORKSPACE"}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <div className="text-center">
                      <Link href="/signup?role=ADMIN" className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 transition-colors">
                        <ArrowLeft className="h-3 w-3" /> Back to signup options
                      </Link>
                    </div>
                  </form>
                )}
              </div>
            ) : accountType === "ADMIN" && (
              <>
                <form onSubmit={handleSignupSubmit} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Workspace title</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Acme Sales Corp"
                        value={formData.workspace}
                        onChange={(e) => setFormData({ ...formData, workspace: sanitizeTextOnly(e.target.value) })}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>Administrator Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Taha"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: sanitizeTextOnly(e.target.value) })}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Email address</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="admin@company.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <PasswordInput
                      label="Password"
                      required
                      autoComplete="new-password"
                      placeholder="Min 7 chars, A-Z, 0-9, !@#"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />

                    <PasswordInput
                      label="Confirm Password"
                      required
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    />
                  </div>

                  {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-sans">{error}</p>}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isLoading ? "Sending verification code…" : "Create account"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="relative flex items-center">
                  <div className="grow border-t border-slate-200" />
                  <span className="mx-3 shrink text-xs text-slate-400">or</span>
                  <div className="grow border-t border-slate-200" />
                </div>

                <a
                  href={`/api/auth/google/start${formData.workspace.trim() ? `?workspace=${encodeURIComponent(formData.workspace.trim())}` : ""}`}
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
              </>
            )}

            <p className="text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-blue-600 hover:text-blue-700 hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
