/**
 * otpLogin.service.ts — the one place that decides whether signing in with a one-time code is
 * allowed (migration 114, module `otp_login`).
 *
 * Called by POST /auth/send-otp and POST /auth/verify-otp before anything is sent or consumed.
 * Only purpose LOGIN is gated: REGISTER, COD_CONFIRM, PAYOUT_CONFIRM and RESET also use OTP codes,
 * and switching off OTP *sign-in* must not break signup, cash-on-delivery or withdrawals.
 */

import { isEnabled } from './module.service.ts';
import { findUserByIdentifier } from '../repositories/user.repository.ts';
import { AppError } from '../plugins/errorHandler.ts';

export const OTP_LOGIN_MODULE = 'otp_login';

type IsEnabledFn = (db: any, cache: any, key: string, context?: Record<string, any>) => Promise<boolean>;
type FindUserFn = (db: any, identifier: string) => Promise<any>;

interface OtpGateInput {
  purpose: string;
  phone?: string | null;
  email?: string | null;
  context?: Record<string, any>;
}

/**
 * Throws 403 MODULE_DISABLED when `purpose` is LOGIN, the `otp_login` module is off, and the
 * account can sign in with a password instead.
 *
 * WHY accounts without a password are let through: staff added at /admin/staff are created with
 * no password (staff.service provisionStaff) and the app has no "forgot password" flow, so a
 * one-time code is their ONLY way in. Switching the public OTP tab off must not lock the team out.
 * An unknown identifier is refused like a password account, so the switch reveals nothing new.
 *
 * WHY not a route preHandler (`requireModule`): the same two endpoints serve the other purposes,
 * which must keep working while OTP sign-in is off.
 */
export async function assertOtpPurposeAllowed(
  db: any,
  cache: any,
  { purpose, phone = null, email = null, context = {} }: OtpGateInput,
  deps: { check?: IsEnabledFn; findUser?: FindUserFn } = {},
): Promise<void> {
  if (purpose !== 'LOGIN') return;
  const check = deps.check ?? isEnabled;
  const findUser = deps.findUser ?? findUserByIdentifier;

  if (await check(db, cache, OTP_LOGIN_MODULE, context)) return;

  const identifier = email || phone;
  const user = identifier ? await findUser(db, identifier) : null;
  if (user && !user.password_hash) return;

  throw new AppError(
    'MODULE_DISABLED',
    'Signing in with a one-time code is turned off. Please sign in with your password.',
    'ওয়ান-টাইম কোড দিয়ে সাইন ইন এখন বন্ধ আছে। পাসওয়ার্ড দিয়ে সাইন ইন করুন।',
    { module_key: OTP_LOGIN_MODULE },
  );
}
