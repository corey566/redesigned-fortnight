"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      router.replace("/portal");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="form card" onSubmit={submit}>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary" disabled={sending}>
        {sending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          displayName: form.get("displayName"),
          email: form.get("email"),
          password: form.get("password"),
          organizationName: form.get("organizationName"),
          organizationSlug: form.get("organizationSlug"),
        }),
      });
      router.replace("/portal");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create account.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="form card" onSubmit={submit}>
      <div className="field"><label htmlFor="displayName">Your name</label><input id="displayName" name="displayName" required minLength={2} /></div>
      <div className="field"><label htmlFor="organizationName">Organization</label><input id="organizationName" name="organizationName" required minLength={2} /></div>
      <div className="field"><label htmlFor="organizationSlug">Organization slug</label><input id="organizationSlug" name="organizationSlug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="example-agency" /></div>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={14} autoComplete="new-password" /></div>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary" disabled={sending}>{sending ? "Creating…" : "Create account"}</button>
    </form>
  );
}
