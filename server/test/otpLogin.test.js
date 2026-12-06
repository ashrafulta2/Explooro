/**
 * otpLogin.test.js — the on/off switch for signing in with a one-time code (migration 114).
 *
 * Invariants:
 * 1. While `otp_login` is off, purpose LOGIN is refused with MODULE_DISABLED for an account that
 *    has a password, and for an identifier with no account.
 * 2. A password-less account (an invited staff member) still gets in, so the switch cannot lock
 *    the team out.
 * 3. The other OTP purposes never consult the switch.
 * 4. The module ships OFF in the seed JSON, the seed SQL and the migration, and the staff
 *    invitation links to the tab the login page would otherwise hide.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertOtpPurposeAllowed, OTP_LOGIN_MODULE } from '../src/services/otpLogin.service.ts';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const accounts = {
  '+8801700000001': { id: 1, password_hash: '$argon2id$stub' },
  '+8801700000002': { id: 2, password_hash: null },
  'staff@example.com': { id: 3, password_hash: null },
};

function deps(enabled) {
  const calls = [];
  return {
    calls,
    check: async (_db, _cache, key) => {
      calls.push(key);
      return enabled;
    },
    findUser: async (_db, identifier) => accounts[identifier] ?? null,
  };
}

describe('otp_login gate', () => {
  test('off: an account with a password is refused with MODULE_DISABLED', async () => {
    await assert.rejects(
      assertOtpPurposeAllowed(null, null, { purpose: 'LOGIN', phone: '+8801700000001' }, deps(false)),
      (err) => err.code === 'MODULE_DISABLED' && err.statusCode === 403 && err.details.module_key === OTP_LOGIN_MODULE,
    );
  });

  test('off: an unknown identifier is refused the same way', async () => {
    await assert.rejects(
      assertOtpPurposeAllowed(null, null, { purpose: 'LOGIN', phone: '+8801799999999' }, deps(false)),
      (err) => err.code === 'MODULE_DISABLED',
    );
  });

  test('off: a password-less account still gets in, by phone or by email', async () => {
    await assertOtpPurposeAllowed(null, null, { purpose: 'LOGIN', phone: '+8801700000002' }, deps(false));
    await assertOtpPurposeAllowed(null, null, { purpose: 'LOGIN', email: 'staff@example.com' }, deps(false));
  });

  test('on: everyone may sign in with a code', async () => {
    await assertOtpPurposeAllowed(null, null, { purpose: 'LOGIN', phone: '+8801700000001' }, deps(true));
  });

  test('other purposes never read the switch', async () => {
    for (const purpose of ['REGISTER', 'COD_CONFIRM', 'PAYOUT_CONFIRM', 'RESET']) {
      const d = deps(false);
      await assertOtpPurposeAllowed(null, null, { purpose, phone: '+8801700000001' }, d);
      assert.deepEqual(d.calls, [], `${purpose} must not consult otp_login`);
    }
  });
});

describe('otp_login wiring', () => {
  test('ships OFF in the seed JSON, the seed SQL and the migration', () => {
    const seed = JSON.parse(read('../src/config/modules.seed.json'));
    const mod = seed.modules.find((m) => m.key === OTP_LOGIN_MODULE);
    assert.ok(mod, 'otp_login is in modules.seed.json');
    assert.equal(mod.default_enabled, false);

    assert.match(read('../src/db/seeds/003_modules.sql'), /\('otp_login', 'trust',[\s\S]*?\n\s+false, false,/);
    assert.match(read('../src/db/migrations/114_otp_login_module.sql'), /'otp_login'[\s\S]*?\n\s+false, false,/);
  });

  test('both OTP endpoints pass through the gate', () => {
    const controller = read('../src/controllers/auth.controller.ts');
    for (const fn of ['sendOtp', 'verifyOtp']) {
      const body = controller.split(`export async function ${fn}(`)[1].split('\nexport ')[0];
      assert.match(body, /assertOtpPurposeAllowed\(/, `${fn} calls the gate`);
    }
  });

  test('the staff invitation opens the OTP tab, and the login page honours it', () => {
    assert.match(read('../src/services/staff.service.ts'), /\/login\?method=otp/);
    const page = read('../../client/src/pages/auth/LoginPage.ts');
    assert.match(page, /query\.method === 'otp'/);
    assert.match(page, /modules\?\.otp_login === true/);
    assert.match(page, /forcedOtp \? '&method=otp'/, 'carries the staff path on to the code page');
  });

  test('the code page sends a LOGIN visit back to /login while the switch is off', () => {
    const page = read('../../client/src/pages/auth/OtpPage.ts');
    assert.match(page, /purpose === 'LOGIN' && query\.method !== 'otp' && appStore\.get\(\)\?\.modules\?\.otp_login !== true/);
    assert.match(page, /navigate\(`\/login\$\{redirectQueryFirst\}`, \{ replace: true \}\)/);
  });
});
