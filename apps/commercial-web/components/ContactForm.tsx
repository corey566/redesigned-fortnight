"use client";

import { FormEvent, useState } from "react";
import { apiRequest } from "@/lib/api";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "success">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("sending");
    const form = new FormData(event.currentTarget);

    try {
      await apiRequest("/leads", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          company: form.get("company"),
          message: form.get("message"),
          source: "marketing-contact",
        }),
      });
      setStatus("success");
      event.currentTarget.reset();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to send request.");
      setStatus("idle");
    }
  }

  return (
    <form className="form card" onSubmit={submit}>
      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" required minLength={2} autoComplete="name" />
      </div>
      <div className="field">
        <label htmlFor="email">Work email</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" autoComplete="organization" />
      </div>
      <div className="field">
        <label htmlFor="message">What are you planning to operate?</label>
        <textarea id="message" name="message" rows={6} required minLength={3} />
      </div>
      {error && <p className="error">{error}</p>}
      {status === "success" && (
        <p className="success">Request received. The sales team can now review the details.</p>
      )}
      <button className="btn btn-primary" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Request demo"}
      </button>
    </form>
  );
}
