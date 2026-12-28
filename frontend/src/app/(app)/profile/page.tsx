"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Plus,
  RotateCw,
  Save,
  X,
} from "lucide-react";
import { useProfile, useProfileUpdate } from "@/hooks/useProfile";
import { startWorkosLink } from "@/app/auth/workos/actions";
import type { ProfileUpdatePayload } from "@/services/api";
import type { User } from "@/types";

interface ProfileFormState {
  name: string;
  bio: string;
  college: string;
  city: string;
  avatarUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  skills: string[];
}

type FormField = keyof ProfileFormState;
type FormErrors = Partial<Record<FormField, string>>;

const MAX_SKILLS = 50;
const MAX_SKILL_LENGTH = 50;
const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#090f1d] px-3.5 py-2.5 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-brand-blue/40";

function safeExternalUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function isHttpUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function cleanSpaces(value: string): string {
  return value.trim().split(/\s+/).filter(Boolean).join(" ");
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function roleLabel(role: User["role"]): string {
  if (role === "super_admin") return "Super administrator";
  if (role === "admin") return "Administrator";
  return "Member";
}

function formatJoined(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(date);
}

function initialForm(user: User): ProfileFormState {
  return {
    name: user.name ?? "",
    bio: user.bio ?? "",
    college: user.college ?? "",
    city: user.city ?? "",
    avatarUrl: user.avatar ?? "",
    githubUrl: user.githubUrl ?? "",
    linkedinUrl: user.linkedinUrl ?? "",
    skills: user.skills ?? [],
  };
}

function validateForm(form: ProfileFormState): FormErrors {
  const errors: FormErrors = {};
  const name = cleanSpaces(form.name);
  if (name.length < 2) errors.name = "Name must contain at least 2 non-space characters.";
  else if (name.length > 100) errors.name = "Name must be at most 100 characters.";
  if (form.bio.trim().length > 2000) errors.bio = "Bio must be at most 2000 characters.";
  if (cleanSpaces(form.college).length > 255) errors.college = "College must be at most 255 characters.";
  if (cleanSpaces(form.city).length > 120) errors.city = "City must be at most 120 characters.";
  for (const [field, value, label] of [
    ["avatarUrl", form.avatarUrl, "Avatar URL"],
    ["githubUrl", form.githubUrl, "GitHub URL"],
    ["linkedinUrl", form.linkedinUrl, "LinkedIn URL"],
  ] as const) {
    const trimmed = value.trim();
    if (trimmed.length > 2048) errors[field] = `${label} must be at most 2048 characters.`;
    else if (trimmed && !isHttpUrl(trimmed)) errors[field] = "Enter a valid http or https URL.";
  }
  if (form.skills.length > MAX_SKILLS) errors.skills = `You can add up to ${MAX_SKILLS} skills.`;
  else if (form.skills.some((skill) => skill.length > MAX_SKILL_LENGTH)) {
    errors.skills = `Each skill must be at most ${MAX_SKILL_LENGTH} characters.`;
  }
  return errors;
}

function toUpdatePayload(form: ProfileFormState): ProfileUpdatePayload {
  return {
    name: cleanSpaces(form.name),
    bio: form.bio.trim() ? form.bio.trim() : null,
    college: cleanSpaces(form.college) || null,
    city: cleanSpaces(form.city) || null,
    avatar_url: form.avatarUrl.trim() || null,
    github_url: form.githubUrl.trim() || null,
    linkedin_url: form.linkedinUrl.trim() || null,
    skills: form.skills,
  };
}

function ProfileLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16" role="status" aria-label="Loading profile">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <div className="h-80 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          <div className="h-44 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
        </div>
        <div className="space-y-6 lg:col-span-8">
          <div className="h-[520px] animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
        </div>
      </div>
    </div>
  );
}

function ProfileError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center" role="alert">
      <h1 className="text-2xl font-bold text-white">Profile could not be loaded</h1>
      <p className="mt-3 text-sm text-slate-400">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40"
      >
        <RotateCw className="h-4 w-4" /> Try again
      </button>
    </div>
  );
}

export default function Profile() {
  const profileQuery = useProfile();
  const updateMutation = useProfileUpdate();
  const [form, setForm] = useState<ProfileFormState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [skillDraft, setSkillDraft] = useState("");
  const [workosStatus, setWorkosStatus] = useState<{ enabled: boolean; ready: boolean; error: string | null } | null>(null);
  const [workosNotice, setWorkosNotice] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/workos/status", { cache: "no-store" })
      .then((response) => response.json())
      .then((status) => {
        if (active) setWorkosStatus(status);
      })
      .catch(() => undefined);
    const workosParam = new URLSearchParams(window.location.search).get("workos");
    if (workosParam === "welcome") {
      setWorkosNotice({ kind: "info", text: "Your HackTrack account was created with WorkOS. Complete your profile details if needed." });
    } else if (workosParam === "linked") {
      setWorkosNotice({ kind: "info", text: "Your WorkOS identity is linked to this HackTrack account." });
    } else if (workosParam === "link-reauth") {
      setWorkosNotice({ kind: "error", text: "Sign in with your HackTrack password again, then retry linking WorkOS." });
    } else if (workosParam === "link-unavailable") {
      setWorkosNotice({ kind: "error", text: "WorkOS linking is temporarily unavailable. Try again shortly." });
    }
    return () => { active = false; };
  }, []);

  const savedProfile = profileQuery.data;

  useEffect(() => {
    if (savedProfile && !form) setForm(initialForm(savedProfile));
  }, [savedProfile, form]);

  if (profileQuery.isPending) return <ProfileLoading />;
  if (profileQuery.isError) {
    const error = profileQuery.error as { message?: string } | null;
    return (
      <ProfileError
        message={error?.message || "The profile service could not be reached."}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }
  if (!savedProfile || !form) return <ProfileLoading />;

  const savedAvatarUrl = safeExternalUrl(savedProfile.avatar);
  const savedGithubUrl = safeExternalUrl(savedProfile.githubUrl);
  const savedLinkedinUrl = safeExternalUrl(savedProfile.linkedinUrl);
  const missingFields = [
    !savedProfile.bio && "bio",
    !savedProfile.college && "college",
    !savedProfile.city && "city",
    savedProfile.skills.length === 0 && "skills",
  ].filter(Boolean) as string[];

  const updateForm = (changes: Partial<ProfileFormState>) => {
    setForm((current) => (current ? { ...current, ...changes } : current));
    setSaveSuccess(false);
    setFormError(null);
  };

  const updateField = (field: FormField, value: string) => {
    updateForm({ [field]: value });
    setFieldErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const addSkill = () => {
    const text = cleanSpaces(skillDraft);
    if (!text) return;
    if (text.length > MAX_SKILL_LENGTH) {
      setFieldErrors((current) => ({ ...current, skills: `Each skill must be at most ${MAX_SKILL_LENGTH} characters.` }));
      return;
    }
    if (form.skills.length >= MAX_SKILLS) {
      setFieldErrors((current) => ({ ...current, skills: `You can add up to ${MAX_SKILLS} skills.` }));
      return;
    }
    if (form.skills.some((skill) => skill.toLowerCase() === text.toLowerCase())) {
      setSkillDraft("");
      return;
    }
    updateForm({ skills: [...form.skills, text] });
    setFieldErrors((current) => {
      if (!("skills" in current)) return current;
      const next = { ...current };
      delete next.skills;
      return next;
    });
    setSkillDraft("");
  };

  const removeSkill = (skill: string) => {
    updateForm({ skills: form.skills.filter((item) => item !== skill) });
  };

  const resetForm = () => {
    setForm(initialForm(savedProfile));
    setFieldErrors({});
    setFormError(null);
    setSaveSuccess(false);
    setSkillDraft("");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveSuccess(false);
    setFormError(null);
    const errors = validateForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      const updated = await updateMutation.mutateAsync(toUpdatePayload(form));
      setForm(initialForm(updated));
      setSaveSuccess(true);
    } catch (cause) {
      const message = (cause as { message?: string } | null)?.message;
      setFormError(message || "Profile could not be saved. Try again.");
    }
  };

  return (
    <div className="relative py-10 font-sans text-slate-300">
      <div className="pointer-events-none absolute left-1/4 top-1/4 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-blue/5 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-1/3 right-1/4 h-[400px] w-[400px] translate-x-1/2 translate-y-1/2 rounded-full bg-brand-purple/5 blur-[130px]" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">Account</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Your profile</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Saved profile details for your HackTrack account.
            </p>
          </div>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 transition hover:text-white"
          >
            <Compass className="h-4 w-4" /> Explore events
          </Link>
        </header>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <section
              aria-label="Profile summary"
              className="glass-panel relative space-y-6 overflow-hidden rounded-2xl border border-white/5 bg-gradient-to-b from-[#0c1328] to-[#070a13] p-8 text-center shadow-xl"
            >
              <div className="relative mx-auto h-28 w-28 rounded-full bg-gradient-to-tr from-brand-indigo via-brand-blue to-brand-purple p-[2.5px] shadow-[0_0_20px_rgba(59,130,246,0.25)]">
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-950 text-2xl font-extrabold tracking-wider text-brand-blue">
                  {savedAvatarUrl ? (
                    <img src={savedAvatarUrl} alt={`${savedProfile.name} avatar`} className="h-full w-full object-cover" />
                  ) : (
                    <span aria-hidden="true">{initialsFor(savedProfile.name)}</span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold tracking-tight text-white">{savedProfile.name}</h2>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-blue">{roleLabel(savedProfile.role)}</p>
                {(savedProfile.city || savedProfile.college) && (
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    {savedProfile.city && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-500" /> {savedProfile.city}
                      </span>
                    )}
                    {savedProfile.college && (
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-slate-500" /> {savedProfile.college}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-center gap-3.5">
                <a
                  href={`mailto:${savedProfile.email}`}
                  aria-label={`Email ${savedProfile.email}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0a101f] text-slate-400 transition-all hover:scale-105 hover:border-brand-blue/50 hover:text-white"
                >
                  <Mail className="h-4 w-4" />
                </a>
                {savedGithubUrl && (
                  <a
                    href={savedGithubUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="GitHub profile"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0a101f] text-slate-400 transition-all hover:scale-105 hover:border-brand-blue/50 hover:text-white"
                  >
                    <Code2 className="h-4 w-4" />
                  </a>
                )}
                {savedLinkedinUrl && (
                  <a
                    href={savedLinkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="LinkedIn profile"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0a101f] text-slate-400 transition-all hover:scale-105 hover:border-brand-blue/50 hover:text-white"
                  >
                    <Link2 className="h-4 w-4" />
                  </a>
                )}
              </div>

              <div className="border-t border-white/5 pt-5 text-left">
                <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">About</h3>
                {savedProfile.bio ? (
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">{savedProfile.bio}</p>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No bio yet.</p>
                )}
              </div>
            </section>

            <section
              aria-label="Profile completeness"
              className="glass-panel space-y-4 rounded-2xl border border-white/5 bg-[#090f1d]/50 p-6 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Profile completeness</span>
                <span className="rounded border border-brand-blue/20 bg-brand-blue/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-blue">
                  {missingFields.length === 0 ? "Complete" : `${missingFields.length} missing`}
                </span>
              </div>
              {missingFields.length === 0 ? (
                <p className="flex items-center gap-2 text-xs text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-brand-blue" /> All optional profile details are filled in.
                </p>
              ) : (
                <div className="space-y-2.5 border-t border-white/5 pt-3">
                  <p className="text-xs leading-relaxed text-slate-400">
                    Optional details not saved yet:
                  </p>
                  <ul className="space-y-2 text-xs font-semibold capitalize text-slate-300">
                    {missingFields.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Circle className="h-3.5 w-3.5 text-slate-600" /> {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section
              aria-label="Account details"
              className="rounded-2xl border border-white/5 bg-[#090f1d] p-6 shadow-xl"
            >
              <h3 className="border-b border-white/5 pb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Account
              </h3>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-1 break-all font-semibold text-slate-200">{savedProfile.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Role</dt>
                  <dd className="mt-1 font-semibold text-slate-200">{roleLabel(savedProfile.role)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Member since</dt>
                  <dd className="mt-1 font-semibold text-slate-200">{formatJoined(savedProfile.createdAt)}</dd>
                </div>
              </dl>
            </section>

            {workosStatus?.enabled && (
              <section
                aria-label="WorkOS account linking"
                className="rounded-2xl border border-white/5 bg-[#090f1d] p-6 shadow-xl"
              >
                <h3 className="border-b border-white/5 pb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                  WorkOS account
                </h3>
                {workosNotice && (
                  <p
                    role={workosNotice.kind === "error" ? "alert" : "status"}
                    className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                      workosNotice.kind === "error"
                        ? "border-amber-400/20 bg-amber-950/20 text-amber-200"
                        : "border-emerald-400/20 bg-emerald-950/20 text-emerald-200"
                    }`}
                  >
                    {workosNotice.text}
                  </p>
                )}
                {workosStatus.ready ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs leading-relaxed text-slate-400">
                      Link your WorkOS identity to this HackTrack account. Your profile, saved events and role stay unchanged.
                    </p>
                    <form action={startWorkosLink}>
                      <button
                        type="submit"
                        className="w-full rounded-xl border border-brand-blue/40 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-blue transition hover:bg-brand-blue/10"
                      >
                        Link WorkOS account
                      </button>
                    </form>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      You may need to sign in with your HackTrack password again before linking.
                    </p>
                  </div>
                ) : (
                  <p role="alert" className="mt-3 text-xs leading-relaxed text-amber-300">
                    WorkOS authentication is enabled but not ready: {workosStatus.error ?? "check the configuration."}
                  </p>
                )}
              </section>
            )}
          </div>

          <div className="space-y-6 lg:col-span-8">
            <section className="glass-panel rounded-2xl border border-white/5 bg-[#090f1d]/50 p-6 shadow-xl sm:p-8">
              <h2 className="border-b border-white/5 pb-4 text-sm font-bold uppercase tracking-wider text-slate-200">
                Edit profile
              </h2>
              <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate aria-label="Edit profile">
                <div className="space-y-1.5">
                  <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-400">
                    Display name
                  </label>
                  <input
                    id="profile-name"
                    name="name"
                    type="text"
                    maxLength={100}
                    autoComplete="name"
                    value={form.name}
                    onChange={(event) => updateField("name", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    className={inputClass}
                  />
                  {fieldErrors.name && <p className="text-xs text-red-400">{fieldErrors.name}</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-bio" className="block text-xs font-semibold text-slate-400">
                    Biography
                  </label>
                  <textarea
                    id="profile-bio"
                    name="bio"
                    rows={5}
                    maxLength={2000}
                    value={form.bio}
                    onChange={(event) => updateField("bio", event.target.value)}
                    placeholder="Share a short summary about you and your interests."
                    aria-invalid={Boolean(fieldErrors.bio)}
                    className={`${inputClass} resize-y`}
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{fieldErrors.bio ? <span className="text-red-400">{fieldErrors.bio}</span> : "Plain text only."}</span>
                    <span>{form.bio.trim().length} / 2000</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-college" className="block text-xs font-semibold text-slate-400">
                      College or university
                    </label>
                    <input
                      id="profile-college"
                      name="college"
                      type="text"
                      maxLength={255}
                      value={form.college}
                      onChange={(event) => updateField("college", event.target.value)}
                      placeholder="e.g. Your college"
                      aria-invalid={Boolean(fieldErrors.college)}
                      className={inputClass}
                    />
                    {fieldErrors.college && <p className="text-xs text-red-400">{fieldErrors.college}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="profile-city" className="block text-xs font-semibold text-slate-400">
                      City or location
                    </label>
                    <input
                      id="profile-city"
                      name="city"
                      type="text"
                      maxLength={120}
                      value={form.city}
                      onChange={(event) => updateField("city", event.target.value)}
                      placeholder="e.g. Pune"
                      aria-invalid={Boolean(fieldErrors.city)}
                      className={inputClass}
                    />
                    {fieldErrors.city && <p className="text-xs text-red-400">{fieldErrors.city}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-avatar-url" className="block text-xs font-semibold text-slate-400">
                    Avatar URL
                  </label>
                  <input
                    id="profile-avatar-url"
                    name="avatar_url"
                    type="url"
                    maxLength={2048}
                    value={form.avatarUrl}
                    onChange={(event) => updateField("avatarUrl", event.target.value)}
                    placeholder="https://example.com/avatar.png"
                    aria-invalid={Boolean(fieldErrors.avatarUrl)}
                    className={inputClass}
                  />
                  {fieldErrors.avatarUrl && <p className="text-xs text-red-400">{fieldErrors.avatarUrl}</p>}
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-github-url" className="block text-xs font-semibold text-slate-400">
                      GitHub URL
                    </label>
                    <input
                      id="profile-github-url"
                      name="github_url"
                      type="url"
                      maxLength={2048}
                      value={form.githubUrl}
                      onChange={(event) => updateField("githubUrl", event.target.value)}
                      placeholder="https://github.com/username"
                      aria-invalid={Boolean(fieldErrors.githubUrl)}
                      className={inputClass}
                    />
                    {fieldErrors.githubUrl && <p className="text-xs text-red-400">{fieldErrors.githubUrl}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="profile-linkedin-url" className="block text-xs font-semibold text-slate-400">
                      LinkedIn URL
                    </label>
                    <input
                      id="profile-linkedin-url"
                      name="linkedin_url"
                      type="url"
                      maxLength={2048}
                      value={form.linkedinUrl}
                      onChange={(event) => updateField("linkedinUrl", event.target.value)}
                      placeholder="https://linkedin.com/in/username"
                      aria-invalid={Boolean(fieldErrors.linkedinUrl)}
                      className={inputClass}
                    />
                    {fieldErrors.linkedinUrl && <p className="text-xs text-red-400">{fieldErrors.linkedinUrl}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="profile-skill-input" className="block text-xs font-semibold text-slate-400">
                    Skills
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="profile-skill-input"
                      type="text"
                      maxLength={MAX_SKILL_LENGTH}
                      value={skillDraft}
                      onChange={(event) => setSkillDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addSkill();
                        }
                      }}
                      placeholder="Add a skill, e.g. Python"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={addSkill}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-brand-blue/40"
                    >
                      <Plus className="h-4 w-4" /> Add skill
                    </button>
                  </div>
                  {fieldErrors.skills && <p className="text-xs text-red-400">{fieldErrors.skills}</p>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {form.skills.length === 0 ? (
                      <span className="text-xs text-slate-500">No skills added yet.</span>
                    ) : (
                      form.skills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#334155] bg-[#0f172a] px-3 py-1.5 font-mono text-xs font-bold text-white"
                        >
                          {skill}
                          <button
                            type="button"
                            aria-label={`Remove ${skill}`}
                            onClick={() => removeSkill(skill)}
                            className="rounded text-slate-400 transition hover:text-brand-pink"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Up to {MAX_SKILLS} skills, {MAX_SKILL_LENGTH} characters each. Duplicates are ignored.
                  </p>
                </div>

                {formError && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-950/20 p-3 text-xs text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formError}
                  </div>
                )}
                {saveSuccess && (
                  <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Profile saved.
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-white/5 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    Email, password and role are managed by account security and cannot be changed here.
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={updateMutation.isPending}
                      className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-300 transition hover:border-white/20 disabled:opacity-50"
                    >
                      Reset changes
                    </button>
                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-indigo to-brand-blue px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:brightness-110 disabled:opacity-60"
                    >
                      {updateMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" /> Save profile
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </section>

            <section aria-label="Saved skills" className="glass-panel rounded-2xl border border-white/5 bg-[#090f1d]/50 p-6 shadow-xl sm:p-8">
              <h2 className="border-b border-white/5 pb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Saved skills
              </h2>
              {savedProfile.skills.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No skills saved yet.</p>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {savedProfile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-[#334155] bg-[#0f172a] px-3.5 py-1.5 font-mono text-xs font-bold text-white"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
