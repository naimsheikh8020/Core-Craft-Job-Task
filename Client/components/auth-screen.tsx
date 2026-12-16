"use client";

import { FormEvent, useState } from "react";
import { apiRequest, jsonBody, User } from "../lib/api";

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await apiRequest<User>(
        `/auth/${mode === "login" ? "login" : "register"}`,
        {
          method: "POST",
          body: jsonBody(
            mode === "login" ? { email, password } : { name, email, password },
          ),
        },
      );
      onAuthenticated(data);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Authentication failed.",
      );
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
          <button
            className={mode === "login" ? "tab active" : "tab"}
            onClick={() => setMode("login")}
            type="button"
          >
            Sign in
          </button>
          <button
            className={mode === "register" ? "tab active" : "tab"}
            onClick={() => setMode("register")}
            type="button"
          >
            Student registration
          </button>
        </div>
        <form className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <label>
              Full name
              <input
                autoComplete="name"
                maxLength={150}
                minLength={2}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={mode === "register" ? 8 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {error && <div className="alert error">{error}</div>}
          <button className="button primary wide" disabled={busy} type="submit">
            {busy
              ? "Please wait..."
              : mode === "login"
                ? "Sign in"
                : "Create student account"}
          </button>
        </form>
        <p className="auth-footnote">
          Accounts are protected with secure, HttpOnly session cookies.
        </p>
      </section>
    </main>
  );
}
