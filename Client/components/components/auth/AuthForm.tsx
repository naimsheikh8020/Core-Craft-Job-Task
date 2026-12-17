// components/auth/AuthForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api/auth";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/components/ui/Toast";

export function AuthForm() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { setUser } = useAuth();
  const router = useRouter();
  const { announce } = useToast();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user =
        mode === "login"
          ? await authApi.login({ email, password })
          : await authApi.register({ name, email, password });
      setUser(user);
      announce("success", `Welcome, ${user.name.split(" ")[0]}!`);
      router.replace("/overview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark">CC</div>
        <p className="eyebrow">CORE CRAFT ACADEMY</p>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="muted">
          {mode === "login"
            ? "Sign in to continue to your academic workspace."
            : "Student registration is open. Your account is created as a student."}
        </p>
        <div className="auth-tabs">
          <button className={mode === "login" ? "tab active" : "tab"} onClick={() => setMode("login")} type="button">Sign in</button>
          <button className={mode === "register" ? "tab active" : "tab"} onClick={() => setMode("register")} type="button">Student registration</button>
        </div>
        <form className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <label>Full name<input autoComplete="name" maxLength={150} minLength={2} onChange={(e) => setName(e.target.value)} required value={name} /></label>
          )}
          <label>Email address<input autoComplete="email" onChange={(e) => setEmail(e.target.value)} required type="email" value={email} /></label>
          <label>Password<input autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : undefined} onChange={(e) => setPassword(e.target.value)} required type="password" value={password} /></label>
          {error && <div className="alert error">{error}</div>}
          <button className="button primary wide" disabled={busy} type="submit">
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create student account"}
          </button>
        </form>
        <p className="auth-footnote">Accounts are protected with secure, HttpOnly session cookies.</p>
      </section>
    </main>
  );
}