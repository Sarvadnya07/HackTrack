"use client";

import Link from "next/link";
import { Terminal, Cpu, Github, Chrome, ArrowRight, RotateCw, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import { useWorkOSAuthStatus } from "@/components/auth/WorkOSAuthFeatureProvider";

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const user = isRegistering
        ? await authApi.register(name, email, password)
        : await authApi.login(email, password);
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

  return (
    <div className="relative min-h-screen flex items-stretch overflow-hidden">
      
      {/* Background glow elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-brand-blue/5 blur-[120px] pointer-events-none" />

      {/* Split screen content container */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12">
        
        {/* LEFT COLUMN: Welcome panel with circuitry theme */}
        <div className="hidden lg:flex lg:col-span-6 bg-[#04060c] border-r border-white/5 relative flex-col justify-between p-12 cyber-grid-dots overflow-hidden">
          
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

        </div>

        {/* RIGHT COLUMN: Authentication credentials input */}
        <div className="lg:col-span-6 flex flex-col justify-center items-center px-4 sm:px-6 lg:px-12 py-12 bg-background">
          
          <div className="w-full max-w-md space-y-8 glass-panel rounded-2xl p-8 border border-white/5 bg-[#090f1d]/50 shadow-xl">
            
            <div className="space-y-2 text-center lg:text-left">
              <h2 className="text-2xl font-bold tracking-tight text-white">{isRegistering ? "Create account" : "Authenticate"}</h2>
              <p className="text-xs text-slate-400 font-semibold tracking-wide uppercase">
                Enter your credentials to access the terminal.
              </p>
            </div>

            {workosAuth.enabled && (
              <section aria-label="WorkOS staging authentication" className="space-y-3 rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">WorkOS Staging</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    This verifies a separate WorkOS identity. Account linking and access to existing HackTrack data are not enabled yet.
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
                <p className="text-[11px] text-slate-500">
                  Provider availability depends on WorkOS Staging configuration. Google, GitHub, Apple and Microsoft credentials have not been verified.
                </p>
              </section>
            )}

            {/* Backend-authenticated form */}
            <form onSubmit={handleLogin} className="space-y-5">
              {isRegistering && (
                <div className="space-y-1.5">
                  <label htmlFor="name" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Name</label>
                  <input id="name" type="text" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="w-full px-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 focus:outline-none focus:border-brand-blue/30 text-sm font-medium tracking-wide transition-all" autoComplete="name" />
                </div>
              )}
              
              {/* Input: Email */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 focus:outline-none focus:border-brand-blue/30 text-sm font-medium tracking-wide transition-all"
                  placeholder="developer@node.local"
                />
              </div>

              {/* Input: Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                    Password
                  </label>
                  <span className="text-[10px] text-slate-500">Password recovery is unavailable</span>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 focus:outline-none focus:border-brand-blue/30 text-sm font-medium tracking-wide transition-all"
                  placeholder="••••••••"
                />
              </div>

              {/* Execute CTA Action */}
              <button
                type="submit"
                disabled={isLoading || loginSuccess}
                className={`w-full py-3 px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${
                  loginSuccess
                    ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
                    : "bg-transparent border-0 text-brand-blue hover:text-white hover:scale-[1.02] shadow-[0_0_20px_rgba(79,140,255,0.1)] drop-shadow-[0_0_8px_rgba(59,130,246,0.8)] font-extrabold"
                }`}
              >
                {isLoading ? (
                  <>
                    <RotateCw className="h-4 w-4 animate-spin text-brand-blue" />
                    Connecting Pipeline...
                  </>
                ) : loginSuccess ? (
                  <>
                    <CheckCircle2 className="h-4.5 w-4.5 text-brand-emerald fill-brand-emerald/10 animate-bounce" />
                    Access Granted
                  </>
                ) : (
                  <>
                    {isRegistering ? "Create Account" : "Execute Login"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
              {error && <p role="alert" className="text-xs text-red-400">{error}</p>}

            </form>

            {/* Separator */}
            <div className="relative py-2.5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/5" />
              </div>
              <div className="relative flex justify-center text-[9px] font-extrabold uppercase tracking-widest">
                <span className="bg-[#090f1d] px-3 text-slate-500">Or Initialize With</span>
              </div>
            </div>

            {/* SSO Integrations */}
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                disabled
                title="OAuth provider integration is not configured"
                className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[#090f1d] border border-white/5 hover:border-white/10 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all"
              >
                <Github className="h-4 w-4" />
                GitHub (unavailable)
              </button>
              <button
                type="button"
                disabled
                title="OAuth provider integration is not configured"
                className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[#090f1d] border border-white/5 hover:border-white/10 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all"
              >
                <Chrome className="h-4 w-4 text-brand-purple" />
                Google (unavailable)
              </button>
            </div>

            {/* Access details */}
            <div className="text-center pt-2 text-xs font-medium text-slate-500">
              {isRegistering ? "Already registered? " : "No account? "}
              <button type="button" onClick={() => { setIsRegistering((value) => !value); setError(null); }} className="text-slate-300 hover:text-brand-blue transition-colors">
                {isRegistering ? "Sign in" : "Create one"}
              </button>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
