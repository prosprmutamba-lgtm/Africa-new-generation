import { z } from "zod";
import { ApiError, ok, readJson, route } from "@/lib/cms/api";
import { cookieOptions, issueSessionToken } from "@/lib/cms/auth";
import { logAudit } from "@/lib/cms/audit";
import { consumeRecoveryCode, getUserById, updateTotpSettings, type UserRecord } from "@/lib/cms/users";
import { decryptTotpSecret, encryptTotpSecret, createTotpSecret, createRecoveryCodes, hashRecoveryCode, matchedTotpStep } from "@/lib/cms/totp";
import { verifyPassword } from "@/lib/cms/password";
import { COOKIE_NAME, SESSION_TTL_SEC } from "@/lib/cms/session-token";

export const dynamic = "force-dynamic";

const body = z.object({
  action: z.enum(["begin", "confirm", "disable"]),
  currentPassword: z.string().max(400),
  code: z.string().trim().max(20).optional(),
});

export const POST = route({}, async (req, me) => {
  if (!me) throw new ApiError(401, "Please sign in again.");
  const input = body.parse(await readJson(req, 10_000));
  const user = await getUserById(me.id);
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash)))
    throw new ApiError(422, "Your current password is incorrect.", { currentPassword: "Incorrect password." });

  let nextUser: UserRecord;
  let data: Record<string, unknown> = { ok: true };

  if (input.action === "begin") {
    const secret = createTotpSecret();
    const encrypted = encryptTotpSecret(secret);
    nextUser = await updateTotpSettings(user.id, {
      enabled: Boolean(user.totpEnabled),
      secretEncrypted: user.totpSecretEncrypted ?? null,
      pendingSecretEncrypted: encrypted,
    }, user.email);
    const label = encodeURIComponent(`Africa New Generation:${user.email}`);
    const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Africa New Generation")}&algorithm=SHA1&digits=6&period=30`;
    data = { ...data, secret, uri, enabled: Boolean(user.totpEnabled) };
    await logAudit(user.email, "Started two-step verification setup");
  } else if (input.action === "confirm") {
    if (!user.totpPendingSecretEncrypted) throw new ApiError(409, "Start setup first to get an authenticator key.");
    const secret = decryptTotpSecret(user.totpPendingSecretEncrypted);
    const step = matchedTotpStep(secret, input.code ?? "");
    if (step === null || (user.totpLastUsedStep !== undefined && step <= user.totpLastUsedStep))
      throw new ApiError(422, "Enter the current 6-digit code from Google Authenticator.", { code: "Invalid or already-used code." });
    const recoveryCodes = createRecoveryCodes();
    nextUser = await updateTotpSettings(user.id, {
      enabled: true,
      secretEncrypted: user.totpPendingSecretEncrypted,
      pendingSecretEncrypted: null,
      lastUsedStep: step,
      recoveryHashes: recoveryCodes.map(hashRecoveryCode),
    }, user.email);
    data = { ...data, recoveryCodes };
    await logAudit(user.email, "Enabled two-step verification");
  } else {
    if (!user.totpEnabled || !user.totpSecretEncrypted) throw new ApiError(409, "Two-step verification is not enabled.");
    const step = matchedTotpStep(decryptTotpSecret(user.totpSecretEncrypted), input.code ?? "");
    const totpAccepted = step !== null && (user.totpLastUsedStep === undefined || step > user.totpLastUsedStep);
    const recoveryAccepted = !totpAccepted && await consumeRecoveryCode(user.id, hashRecoveryCode(input.code ?? ""));
    if (!totpAccepted && !recoveryAccepted)
      throw new ApiError(422, "Enter a current authenticator code or an unused recovery code.", { code: "Invalid or already-used code." });
    nextUser = await updateTotpSettings(user.id, {
      enabled: false,
      secretEncrypted: null,
      pendingSecretEncrypted: null,
      ...(totpAccepted && step !== null ? { lastUsedStep: step } : {}),
      recoveryHashes: [],
    }, user.email);
    await logAudit(user.email, "Disabled two-step verification");
  }

  const res = ok(data);
  res.cookies.set(COOKIE_NAME, await issueSessionToken(nextUser), cookieOptions(SESSION_TTL_SEC));
  return res;
});
