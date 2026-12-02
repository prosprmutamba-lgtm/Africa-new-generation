import { z } from "zod";
import { ApiError, clientIp, ok, readJson, route } from "@/lib/cms/api";
import { cookieOptions, issueSessionToken } from "@/lib/cms/auth";
import { logAudit } from "@/lib/cms/audit";
import { loginAllowed, recordLoginFailure, recordLoginSuccess } from "@/lib/cms/rate-limit";
import { COOKIE_NAME, SESSION_TTL_SEC, sessionSecret, verifyLoginChallenge } from "@/lib/cms/session-token";
import { consumeRecoveryCode, consumeTotpStep, getUserById, recordLogin, toPublic } from "@/lib/cms/users";
import { decryptTotpSecret, hashRecoveryCode, matchedTotpStep } from "@/lib/cms/totp";

export const dynamic = "force-dynamic";

const body = z.object({ challengeToken: z.string().max(2000), code: z.string().trim().max(20) });

export const POST = route({ role: null }, async (req) => {
  const { challengeToken, code } = body.parse(await readJson(req, 10_000));
  const challenge = await verifyLoginChallenge(challengeToken, sessionSecret());
  if (!challenge) throw new ApiError(401, "The verification request expired. Sign in again.");

  const keys = [`ip:${clientIp(req)}`, `totp:${challenge.uid}`];
  const gate = loginAllowed(keys);
  if (!gate.allowed) throw new ApiError(429, `Too many incorrect codes. Try again in ${Math.max(1, Math.ceil(gate.retryAfterSec / 60))} minutes.`);

  const user = await getUserById(challenge.uid);
  if (!user || user.disabled || user.sessionVersion !== challenge.sv || !user.totpEnabled || !user.totpSecretEncrypted)
    throw new ApiError(401, "The verification request is no longer valid. Sign in again.");

  const step = matchedTotpStep(decryptTotpSecret(user.totpSecretEncrypted), code);
  const totpAccepted = step !== null && (user.totpLastUsedStep === undefined || step > user.totpLastUsedStep) && await consumeTotpStep(user.id, step);
  const recoveryAccepted = !totpAccepted && await consumeRecoveryCode(user.id, hashRecoveryCode(code));
  if (!totpAccepted && !recoveryAccepted) {
    recordLoginFailure(keys);
    throw new ApiError(401, "The verification code is incorrect or has already been used.");
  }

  recordLoginSuccess(`totp:${user.id}`);
  recordLoginSuccess(`email:${user.email}`);
  await recordLogin(user.id);
  await logAudit(user.email, "Signed in with two-step verification");
  const res = ok({ ok: true, user: toPublic(user) });
  res.cookies.set(COOKIE_NAME, await issueSessionToken(user), cookieOptions(SESSION_TTL_SEC));
  return res;
});
