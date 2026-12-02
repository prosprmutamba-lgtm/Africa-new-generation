"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, TextField, api, errorText, useToast } from "./ui";

export function AccountForm({ name, email, role, totpEnabled }: { name: string; email: string; role: string; totpEnabled: boolean }) {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [mfaPassword, setMfaPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState(totpEnabled);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaSuccess, setMfaSuccess] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  async function manageTwoStep() {
    setMfaBusy(true);
    setMfaError(null);
    setMfaSuccess(null);
    try {
      if (mfaSecret) {
        const result = await api<{ recoveryCodes: string[] }>("/api/admin/account/totp", { method: "POST", json: { action: "confirm", currentPassword: mfaPassword, code: mfaCode } });
        setMfaEnabled(true);
        setRecoveryCodes(result.recoveryCodes);
        setMfaSecret(null);
        setMfaPassword("");
        setMfaCode("");
        setMfaSuccess("Two-step verification is now enabled.");
        toast({ type: "success", text: "Two-step verification enabled." });
      } else if (mfaEnabled) {
        await api("/api/admin/account/totp", { method: "POST", json: { action: "disable", currentPassword: mfaPassword, code: mfaCode } });
        setMfaEnabled(false);
        setMfaPassword("");
        setMfaCode("");
        setMfaSuccess("Two-step verification has been disabled.");
      } else {
        const result = await api<{ secret: string }>("/api/admin/account/totp", { method: "POST", json: { action: "begin", currentPassword: mfaPassword } });
        setMfaSecret(result.secret);
        setMfaCode("");
        setMfaSuccess(null);
      }
    } catch (err) {
      setMfaError(errorText(err));
    } finally {
      setMfaBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== again) return setErrors({ again: "The two passwords do not match." });
    setBusy(true);
    setErrors({});
    try {
      await api("/api/admin/account", { method: "POST", json: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setAgain("");
      toast({ type: "success", text: "Password changed. Other devices were signed out." });
    } catch (err) {
      const fields = (err as { fields?: Record<string, string> }).fields;
      setErrors(fields ?? { currentPassword: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="font-heading text-lg font-semibold">Your details</h2>
        <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
          <dt className="text-muted-foreground">Name</dt><dd>{name}</dd>
          <dt className="text-muted-foreground">Email</dt><dd>{email}</dd>
          <dt className="text-muted-foreground">Role</dt><dd>{role === "admin" ? "Administrator" : "Editor"}</dd>
        </dl>
      </Card>
      <Card className="p-5 sm:p-6">
        <h2 className="font-heading text-lg font-semibold">Change your password</h2>
        <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
          <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={setCurrent} error={errors.currentPassword} />
          <TextField label="New password" type="password" autoComplete="new-password" value={next} onChange={setNext} error={errors.newPassword} hint="At least 12 characters. A few random words work well." />
          <TextField label="Repeat the new password" type="password" autoComplete="new-password" value={again} onChange={setAgain} error={errors.again} />
          <Button type="submit" loading={busy} disabled={!current || !next || !again}>Change password</Button>
        </form>
      </Card>
      <Card className="p-5 sm:p-6">
        <h2 className="font-heading text-lg font-semibold">Two-step verification</h2>
        <p className="mt-2 text-sm text-muted-foreground">Use Google Authenticator to confirm sign-ins with a time-based code.</p>
        <div className="mt-4 space-y-4">
          {mfaSecret && (
            <div className="rounded-xl border border-border bg-white p-4 text-sm">
              <p className="font-semibold">Add this account in Google Authenticator</p>
              <p className="mt-2 text-muted-foreground">Tap +, choose “Enter a setup key”, use your email as the account name, and enter this key:</p>
              <p className="mt-2 select-all break-all rounded-lg bg-muted px-3 py-2 font-mono tracking-wide">{mfaSecret}</p>
              <p className="mt-2 text-muted-foreground">Then enter the current 6-digit code below to finish setup.</p>
            </div>
          )}
          {recoveryCodes.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Save these recovery codes now</p>
              <p className="mt-1">Each code works once if you lose access to your authenticator. They will not be shown again.</p>
              <ul className="mt-3 grid grid-cols-2 gap-2 font-mono">
                {recoveryCodes.map((recoveryCode) => <li key={recoveryCode} className="rounded bg-white px-2 py-1">{recoveryCode}</li>)}
              </ul>
            </div>
          )}
          <TextField label="Current password" type="password" autoComplete="current-password" value={mfaPassword} onChange={setMfaPassword} />
          {(mfaSecret || mfaEnabled) && <TextField label="Authenticator code or recovery code" autoComplete="one-time-code" value={mfaCode} onChange={setMfaCode} placeholder="6-digit code" />}
          {mfaError && <p role="alert" className="text-sm text-red-700">{mfaError}</p>}
          {mfaSuccess && <p role="status" className="text-sm text-green-700">{mfaSuccess}</p>}
          <div className="flex flex-wrap gap-3">
            <Button loading={mfaBusy} disabled={!mfaPassword || ((mfaEnabled || mfaSecret !== null) && mfaCode.length < 6)} variant={mfaEnabled ? "danger" : "primary"} onClick={manageTwoStep}>
              {mfaSecret ? "Verify and enable" : mfaEnabled ? "Disable two-step verification" : "Set up Google Authenticator"}
            </Button>
            {mfaSecret && <Button variant="secondary" onClick={() => { setMfaSecret(null); setMfaCode(""); setMfaError(null); }}>Cancel setup</Button>}
          </div>
          <p className="text-xs text-muted-foreground">Sign-in requires a fresh authenticator code when enabled. You may also use each recovery code once.</p>
        </div>
      </Card>
    </div>
  );
}
