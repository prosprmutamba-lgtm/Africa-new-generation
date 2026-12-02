"use client";

import { useState, type FormEvent } from "react";
import { Button, TextField, api, errorText } from "./ui";

export function LoginForm({ configured }: { configured: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (challengeToken) {
        await api("/api/admin/login/verify", { method: "POST", json: { challengeToken, code } });
        window.location.href = "/admin"; // full load so the new cookie is used from the first request
      } else {
        const result = await api<{ requiresTwoFactor?: boolean; challengeToken?: string }>("/api/admin/login", { method: "POST", json: { email, password } });
        if (result.requiresTwoFactor && result.challengeToken) {
          setChallengeToken(result.challengeToken);
          setPassword("");
          setError(null);
          setBusy(false);
          return;
        }
        window.location.href = "/admin"; // full load so the new cookie is used from the first request
      }
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
      {!configured && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          The server is missing its ADMIN_SESSION_SECRET setting, so sign-in cannot work yet. See docs/ADMIN.md, section “Configuration”.
        </p>
      )}
      {!challengeToken ? (
        <>
          <TextField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} />
          <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Enter a 6-digit Google Authenticator code or one of your unused recovery codes.</p>
          <TextField label="Authenticator code" autoComplete="one-time-code" value={code} onChange={setCode} placeholder="000000" />
          <button type="button" className="text-xs text-brand-blue-600 hover:underline" onClick={() => { setChallengeToken(null); setCode(""); setError(null); }}>Use a different sign-in</button>
        </>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <Button type="submit" loading={busy} disabled={challengeToken ? code.length < 6 : !email || !password} className="w-full">
        {busy ? "Signing in…" : challengeToken ? "Verify code" : "Sign in"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">Forgot your password? Ask an administrator to reset it.</p>
    </form>
  );
}
