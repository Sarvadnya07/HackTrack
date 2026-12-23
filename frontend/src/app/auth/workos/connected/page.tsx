import { withAuth } from "@workos-inc/authkit-nextjs";
import { redirect } from "next/navigation";
import { signOutOfWorkos } from "@/app/auth/workos/actions";

export const dynamic = "force-dynamic";

export default async function WorkosConnectedPage() {
  const { user } = await withAuth();

  if (!user) {
    redirect("/join");
  }

  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center px-4 py-16">
      <section className="w-full space-y-6 rounded-2xl border border-brand-blue/20 bg-[#090f1d]/80 p-6 shadow-xl sm:p-10">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-blue">WorkOS Staging verification</p>
          <h1 className="text-2xl font-bold text-white">WorkOS identity authenticated</h1>
        </div>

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

        <div className="space-y-2 text-sm leading-relaxed text-slate-400">
          <p>Your WorkOS identity is authenticated successfully. HackTrack account linking is not yet enabled.</p>
          <p>Existing HackTrack account data continues to use the legacy authentication system. This WorkOS session does not grant access to HackTrack profile, saved event, recommendation or admin data.</p>
        </div>

        <form action={signOutOfWorkos}>
          <button type="submit" className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
            Sign out of WorkOS
          </button>
        </form>
      </section>
    </main>
  );
}
