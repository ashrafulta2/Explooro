-- 114_otp_login_module.sql — an on/off switch for signing in with a one-time code.
--
-- The sign-in page offered two tabs, Password and OTP Sign In. The owner wants OTP sign-in off for
-- now and switchable later without a deploy, so it becomes the `otp_login` module, toggled at
-- /admin/platform/modules (platform.module.toggle).
--
-- WHY it ships OFF (is_enabled false): that is the state the owner asked for on 2026-12-06. While
-- off, the login page hides the tab and POST /auth/send-otp and /auth/verify-otp refuse purpose
-- LOGIN with 403 MODULE_DISABLED (services/otpLogin.service.ts). The other OTP purposes
-- (REGISTER, COD_CONFIRM, PAYOUT_CONFIRM, RESET) are untouched.
--
-- ON CONFLICT DO NOTHING: a database where the owner already switched it keeps their choice.

INSERT INTO platform_modules (
  key, group_key, label_en, label_bn, description_en, description_bn,
  is_enabled, default_enabled, settings_json, settings_schema, depends_on
)
VALUES (
  'otp_login', 'trust',
  'Sign in with a one-time code', 'ওয়ান-টাইম কোড দিয়ে সাইন ইন',
  'Adds an OTP Sign In tab on the sign-in page: a code sent by SMS or email instead of a password. OFF hides the tab and the server refuses OTP sign-in. Registration codes and payment confirmations are not affected.',
  'সাইন ইন পেজে OTP Sign In ট্যাব যোগ করে: পাসওয়ার্ডের বদলে এসএমএস বা ইমেইলে পাঠানো কোড। বন্ধ থাকলে ট্যাবটি লুকানো থাকে এবং সার্ভার OTP দিয়ে সাইন ইন নেয় না। রেজিস্ট্রেশনের কোড ও পেমেন্ট নিশ্চিতকরণে এর প্রভাব নেই।',
  false, false,
  '{}'::jsonb,
  NULL,
  ARRAY[]::text[]
)
ON CONFLICT (key) DO NOTHING;
