import { withAuth } from "@workos-inc/authkit-nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutOfWorkos } from "@/app/auth/workos/actions";
import { getSanitizedReturnTo } from "@/lib/auth/workos-config";

export const dynamic = "force-dynamic";

type ConnectedSearchParams = {
  status?: string | string[];
  returnTo?: string | string[];
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function statusMessage(status: string | undefined): { title: string; body: string; actionHref?: string; actionLabel?: string } {
  if (status === "link_required") {
    return {
      title: "Link your existing HackTrack account",
      body: "An existing HackTrack account uses this email. Sign in with your current HackTrack credentials and link your WorkOS identity securely.",
      actionHref: "/join",
      actionLabel: "Sign in with HackTrack credentials",
    };
  }
  if (status === "invalid") {
    return {
      title: "WorkOS session could not be verified",
      body: "Your WorkOS session is invalid or expired. Sign in again to continue.",
      actionHref: "/sign-in",
      actionLabel: "Sign in with WorkOS again",
    };
  }
  if (status === "inactive") {
    return {
      title: "HackTrack account unavailable",
      body: "This HackTrack account is inactive or unavailable. Contact an administrator if you need help.",
    };
  }
  if (status === "link_failed") {
    return {
      title: "WorkOS account could not be linked",
      body: "The linking request expired or is no longer valid. Sign in with your HackTrack password again and retry linking from your profile.",
      actionHref: "/join",
      actionLabel: "Sign in with HackTrack credentials",
    };
  }
  if (status?.startsWith("onboarding_")) {
    return {
      title: "More information is required",
      body: "Your WorkOS email address is missing or not verified. Verify your email with WorkOS, then sign in again to finish creating your HackTrack account.",
      actionHref: "/sign-in",
      actionLabel: "Continue with WorkOS",
    };
  }
  if (status === "unavailable") {
    return {
      title: "Authentication temporarily unavailable",
      body: "HackTrack could not complete sign-in right now. Wait a moment and try again.",
      actionHref: "/sign-in",
      actionLabel: "Retry sign-in",
    };
  }
  return {
    title: "WorkOS identity authenticated",
    body: "Your WorkOS session is ready. Continue to finish signing in to HackTrack.",
    actionHref: "/auth/workos/complete",
    actionLabel: "Continue",
  };
}

export default async function WorkosConnectedPage({
  searchParams,
}: {
  searchParams: Promise<ConnectedSearchParams>;
}) {
  const { user } = await withAuth();

  if (!user) {
    redirect("/join");
  }

  const params = await searchParams;
  const status = firstValue(params.status);
  const returnTo = getSanitizedReturnTo(params.returnTo);
  const message = statusMessage(status);
  const actionHref = message.actionHref === "/auth/workos/complete" && returnTo
    ? `/auth/workos/complete?returnTo=${encodeURIComponent(returnTo)}`
    : message.actionHref;
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center px-4 py-16">
      <section className="w-full space-y-6 rounded-2xl border border-brand-blue/20 bg-[#090f1d]/80 p-6 shadow-xl sm:p-10">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-blue">WorkOS sign-in</p>
          <h1 className="text-2xl font-bold text-white">{message.title}</h1>
        </div>

        {(displayName || user.email) && (
          <dl className="space-y-3 rounded-xl border border-white/5 bg-black/20 p-4 text-sm">
            {displayName && (
              <div>
                <dt className="text-xs text-slate-500">Name</dt>
                <dd className="mt-1 text-slate-200">{displayName}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-200">{user.email}</dd>
            </div>
          </dl>
        )}

        <p className="text-sm leading-relaxed text-slate-400">{message.body}</p>

        <div className="flex flex-wrap items-center gap-3">
          {actionHref && (
            <Link
              href={actionHref}
              className="rounded-lg border border-brand-blue/40 px-4 py-2.5 text-sm font-semibold text-brand-blue transition-colors hover:bg-brand-blue/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
            >
              {message.actionLabel}
            </Link>
          )}
          <form action={signOutOfWorkos}>
            <button type="submit" className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
              Sign out of WorkOS
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
