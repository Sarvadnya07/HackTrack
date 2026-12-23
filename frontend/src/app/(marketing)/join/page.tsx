"use client";

import Link from "next/link";
import { Terminal, Cpu, ArrowRight, RotateCw, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import { useWorkOSAuthStatus } from "@/components/auth/WorkOSAuthFeatureProvider";

type FieldErrors = Partial<Record<"name" | "email" | "password", string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateFields(name: string, email: string, password: string, isRegistering: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedEmail = email.trim();
  if (isRegistering && name.trim().length < 2) {
    errors.name = "Enter your name.";
  }
  if (!trimmedEmail) {
    errors.email = "Enter your email address.";
  } else if (trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = "Enter a valid email address, for example you@example.com.";
  }
  if (!password) {
    errors.password = "Enter your password.";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  return errors;
}

export default function Join() {
  const router = useRouter();
  const workosAuth = useWorkOSAuthStatus();
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || loginSuccess) return;

    const trimmedEmail = email.trim();
    const nextFieldErrors = validateFields(name, trimmedEmail, password, isRegistering);
    setError(null);
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setIsLoading(true);
    try {
      const user = isRegistering
        ? await authApi.register(name.trim(), trimmedEmail, password)
        : await authApi.login(trimmedEmail, password);
      useAppStore.getState().setUser(user);
      setLoginSuccess(true);
      router.push("/profile");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : (cause as { message?: string })?.message;
      setError(message || "Unable to sign in. Check your details and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const changeMode = () => {
    setIsRegistering((value) => !value);
    setError(null);
    setFieldErrors({});
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-background">
      
      {/* Background glow elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-brand-blue/5 blur-[120px] pointer-events-none" />

      {/* Split screen content container */}
      <div className="grid min-h-dvh w-full grid-cols-1 lg:grid-cols-12">
        
        {/* LEFT COLUMN: Welcome panel with circuitry theme */}
        <aside className="relative hidden overflow-hidden border-r border-white/5 bg-[#04060c] p-12 cyber-grid-dots lg:sticky lg:top-0 lg:col-span-6 lg:flex lg:h-dvh lg:flex-col lg:justify-between">
          
          {/* Futuristic Microchip Silicon Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5 z-0">
            <svg width="400" height="400" viewBox="0 0 400 400" fill="none" className="w-full max-w-[340px] aspect-square text-brand-blue">
              {/* Circuit pathways */}
              <path d="M 50,200 L 150,200" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              <path d="M 350,200 L 250,200" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              <path d="M 200,50 L 200,150" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              <path d="M 200,350 L 200,250" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              
              <path d="M 50,50 L 150,150" stroke="currentColor" strokeWidth="1" opacity="0.5" />
              <path d="M 350,350 L 250,250" stroke="currentColor" strokeWidth="1" opacity="0.5" />
              <path d="M 350,50 L 250,150" stroke="currentColor" strokeWidth="1" opacity="0.5" />
              <path d="M 50,350 L 150,250" stroke="currentColor" strokeWidth="1" opacity="0.5" />

              {/* Silicon Body */}
              <rect x="130" y="130" width="140" height="140" rx="12" fill="#090f1d" stroke="currentColor" strokeWidth="2.5" className="shadow-lg" />
              
              {/* Outer pins */}
              {/* Top pins */}
              <rect x="150" y="118" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="175" y="118" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="200" y="118" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="217" y="118" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="242" y="118" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />

              {/* Bottom pins */}
              <rect x="150" y="270" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="175" y="270" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="200" y="270" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="217" y="270" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="242" y="270" width="8" height="12" rx="2" fill="currentColor" opacity="0.7" />

              {/* Left pins */}
              <rect x="118" y="150" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="118" y="175" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="118" y="200" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="118" y="217" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="118" y="242" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />

              {/* Right pins */}
              <rect x="270" y="150" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="270" y="175" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="270" y="200" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="270" y="217" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="270" y="242" width="12" height="8" rx="2" fill="currentColor" opacity="0.7" />

              {/* Central Text on chip */}
              <text x="200" y="208" textAnchor="middle" fill="currentColor" className="font-mono text-[10px] font-extrabold tracking-[0.25em]" opacity="0.8">HACKTRACK</text>
            </svg>
          </div>

          {/* Top Logo */}
          <Link href="/" className="flex items-center gap-2 group z-10">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-400 group-hover:text-brand-blue transition-all duration-300">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="font-bold text-slate-200 group-hover:text-white transition-colors duration-300">
              HackTrack
            </span>
          </Link>

          {/* Core Branding Information */}
          <div className="space-y-6 z-10 max-w-md my-auto">
            
            <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
              Welcome to <span className="bg-gradient-to-r from-brand-blue to-brand-purple bg-clip-text text-transparent">HackTrack.</span>
            </h1>
            
            <p className="text-slate-400 text-sm leading-relaxed font-normal">
              Discover hackathons, workshops, competitions and conferences. Create an account to save your profile and skills.
            </p>

          </div>

          <div className="flex items-center gap-3 text-slate-600 text-xs font-semibold uppercase tracking-wider z-10">
            <Cpu className="h-4.5 w-4.5 text-slate-500" aria-hidden="true" />
            <span>HackTrack Phase 1</span>
          </div>

          {/* Diagonal laser aesthetic lines */}
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gradient-to-bl from-brand-blue/5 via-brand-purple/5 to-transparent rounded-full blur-[100px] pointer-events-none" />

        </aside>

        {/* RIGHT COLUMN: Authentication credentials input */}
        <main className="flex min-h-dvh flex-col items-center bg-background px-4 py-8 sm:px-6 sm:py-12 lg:col-span-6 lg:px-12">
          
          <div className="my-auto w-full max-w-md space-y-6 rounded-2xl border border-white/5 bg-[#090f1d]/50 p-6 shadow-xl glass-panel sm:p-8">
            
            <div className="space-y-2 text-center lg:text-left">
              <h2 className="text-2xl font-bold tracking-tight text-white">{isRegistering ? "Create your HackTrack account" : "Sign in to HackTrack"}</h2>
              <p className="text-sm leading-relaxed text-slate-400">
                {isRegistering
                  ? "Use your email and a password of at least 8 characters. Your session uses a secure HttpOnly cookie."
                  : "Use the email and password for your HackTrack account."}
              </p>
            </div>

            {workosAuth.enabled && (
              <section aria-label="WorkOS staging authentication" className="space-y-3 rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">WorkOS Staging</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Sign in or create a HackTrack account with WorkOS. Existing HackTrack accounts must sign in with email and password, then link WorkOS from the profile page.
                  </p>
                </div>
                {workosAuth.ready ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <a href="/sign-in" className="rounded-lg border border-brand-blue/40 px-3 py-2.5 text-center text-xs font-semibold text-brand-blue transition-colors hover:bg-brand-blue/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
                      Sign in with WorkOS
                    </a>
                    <a href="/sign-up" className="rounded-lg border border-white/10 px-3 py-2.5 text-center text-xs font-semibold text-slate-200 transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
                      Sign up with WorkOS
                    </a>
                  </div>
                ) : (
                  <p role="alert" className="text-xs text-amber-300">
                    WorkOS authentication is enabled but not ready: {workosAuth.error ?? "check the local WorkOS configuration."}
                  </p>
                )}
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Provider availability is controlled by WorkOS Staging. This page does not advertise Google, GitHub, Apple or Microsoft unless they are verified.
                </p>
              </section>
            )}

            {/* Separator */}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/5" />
              </div>
              <div className="relative flex justify-center text-[10px] font-bold uppercase tracking-widest">
                <span className="bg-[#090f1d] px-3 text-slate-500">HackTrack email and password</span>
              </div>
            </div>

            {/* Backend-authenticated form */}
            <form onSubmit={handleLogin} noValidate aria-busy={isLoading} className="space-y-5">
              {isRegistering && (
                <div className="space-y-1.5">
                  <label htmlFor="name" className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">Name</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (fieldErrors.name) setFieldErrors((current) => ({ ...current, name: undefined }));
                    }}
                    className="w-full rounded-xl border border-white/10 bg-[#090f1d] px-4 py-2.5 text-sm font-medium text-slate-200 transition-all focus:border-brand-blue/60 focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                    autoComplete="name"
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? "name-error" : undefined}
                  />
                  {fieldErrors.name && <p id="name-error" role="alert" className="text-xs text-red-400">{fieldErrors.name}</p>}
                </div>
              )}
              
              {/* Input: Email */}
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
                  }}
                  className="w-full rounded-xl border border-white/10 bg-[#090f1d] px-4 py-2.5 text-sm font-medium text-slate-200 transition-all focus:border-brand-blue/60 focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  placeholder="you@example.com"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                />
                {fieldErrors.email && <p id="email-error" role="alert" className="text-xs text-red-400">{fieldErrors.email}</p>}
              </div>

              {/* Input: Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="password" className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Password
                  </label>
                  <span className="text-right text-[10px] text-slate-500">Password recovery is not available yet</span>
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
                  }}
                  className="w-full rounded-xl border border-white/10 bg-[#090f1d] px-4 py-2.5 text-sm font-medium text-slate-200 transition-all focus:border-brand-blue/60 focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  placeholder="Enter your password"
                  autoComplete={isRegistering ? "new-password" : "current-password"}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                />
                {fieldErrors.password && <p id="password-error" role="alert" className="text-xs text-red-400">{fieldErrors.password}</p>}
              </div>

              {/* Execute CTA Action */}
              <button
                type="submit"
                disabled={isLoading || loginSuccess}
                aria-busy={isLoading}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-widest transition-all duration-300 ${
                  loginSuccess
                    ? "border border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald"
                    : "border border-brand-blue/40 bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-60"
                }`}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="h-4 w-4 animate-spin text-brand-blue" />
                    {isRegistering ? "Creating account..." : "Signing in..."}
                  </>
                ) : loginSuccess ? (
                  <>
                    <CheckCircle2 className="h-4.5 w-4.5 text-brand-emerald fill-brand-emerald/10 animate-bounce" />
                    Access granted
                  </>
                ) : (
                  <>
                    {isRegistering ? "Create account" : "Sign in"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
              {error && <p role="alert" aria-live="assertive" className="text-xs text-red-400">{error}</p>}
              <p className="sr-only" role="status" aria-live="polite">
                {isLoading ? (isRegistering ? "Creating your account." : "Signing you in.") : ""}
              </p>

            </form>

            {/* Provider availability */}
            <section aria-labelledby="other-providers-heading" className="rounded-xl border border-white/5 bg-black/10 p-3">
              <h3 id="other-providers-heading" className="text-xs font-semibold text-slate-300">Other sign-in providers</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                Direct Google, GitHub, Apple and Microsoft sign-in is not configured. Use WorkOS Staging when available, or your HackTrack email and password.
              </p>
            </section>

            {/* Access details */}
            <div className="pt-1 text-center text-xs font-medium text-slate-500">
              {isRegistering ? "Already registered? " : "No account? "}
              <button type="button" onClick={changeMode} className="text-slate-300 transition-colors hover:text-brand-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
                {isRegistering ? "Sign in" : "Create one"}
              </button>
            </div>

          </div>

        </main>

      </div>

    </div>
  );
}
