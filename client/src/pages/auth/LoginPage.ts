/**
 * LoginPage.ts — Unified authentication page (Prompt 2.8).
 *
 * Supports:
 * 1. Password login flow.
 * 2. Phone OTP login flow (requests OTP and transitions to /auth/otp), only while the `otp_login`
 *    module is on (migration 114) or the link says `?method=otp` (staff invitations).
 * 3. 2FA challenge interception for staff accounts.
 * 4. Bengali-first copy & accessible 44px touch targets.
 */

import { loginWithPassword, sendOtp } from '../../services/session.ts';
import { pickMessage } from '../../core/api.ts';
import { t } from '../../services/i18n.ts';
import { toast } from '../../services/toast.ts';
import { homePathForRoles } from '../../config/navigation.ts';
import { appStore } from '../../state/appStore.ts';
import { subscribeFeatureFlags } from '../../services/featureFlags.ts';
import { Button } from '../../components/ui/Button.ts';
import { getExplooroLogoSvg, formatExplooroBrandText } from '../../components/ui/icons.ts';
import type { PageContext } from '../types.ts';

/**
 * "01711000001", "8801711000001" and "+8801711000001" all become "+8801711000001"; anything else is
 * returned as typed. WHY: the box's placeholder says 017XXXXXXXX but the API's phone field only
 * takes +880…, so the number as shown was refused. Mirrors `canonicalBdPhone` in
 * server/src/repositories/user.repository.ts.
 */
export function canonicalBdPhone(raw: string): string {
  const compact = String(raw ?? '').replace(/[\s()-]/g, '');
  const match = compact.match(/^(?:\+?880|0)(1[3-9]\d{8})$/);
  return match ? `+880${match[1]}` : String(raw ?? '').trim();
}

export default function LoginPage(container: HTMLElement, { query = {}, navigate }: PageContext) {
  container.replaceChildren();

  // WHY: this defaulted to '/', so signing in without an explicit ?redirect dropped staff on
  // the customer marketplace — a super admin had to navigate to their own console by hand every
  // session. `landingPath()` is resolved AFTER sign-in, when the roles are actually known.
  const explicitRedirect = query.redirect ? decodeURIComponent(query.redirect) : null;
  const landingPath = (session) => explicitRedirect || homePathForRoles(session?.roles || session?.user?.roles || []);
  /** `&redirect=…` only when the user actually asked for a destination; otherwise the final auth
   *  step resolves the role's own home. */
  const redirectQuery = explicitRedirect ? `&redirect=${encodeURIComponent(explicitRedirect)}` : '';
  const redirectQueryFirst = explicitRedirect ? `?redirect=${encodeURIComponent(explicitRedirect)}` : '';

  // WHY: a signed-in user who opens /login (a bookmark, the back button, a stale link) got the
  // sign-in form inside their own signed-in shell. They already have a session, so send them on.
  const auth = appStore.get().auth;
  if (auth?.isAuthenticated) {
    navigate(landingPath(auth), { replace: true });
    return () => {};
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'auth-container';

  const card = document.createElement('div');
  card.className = 'auth-card';

  // Header
  const header = document.createElement('div');
  header.className = 'auth-header';

  const brand = document.createElement('div');
  brand.className = 'auth-brand';
  brand.innerHTML = `${getExplooroLogoSvg({ size: 30 })} <span>${formatExplooroBrandText('Explooro')}</span>`;

  const title = document.createElement('h1');
  title.className = 'auth-title';
  title.textContent = t('auth.login.title');

  const subtitle = document.createElement('p');
  subtitle.className = 'auth-subtitle';
  subtitle.textContent = t('auth.login.subtitle');

  header.append(brand, title, subtitle);

  // Mode Switch Tabs (Password vs OTP)
  // WHY `=== true` and not isFeatureEnabled(): that helper reads an unknown module as ON, so the
  // tab would flash in before GET /modules answers. OTP sign-in is opt-in (it ships OFF).
  // WHY `?method=otp` also shows it: staff are created without a password and their invitation
  // links here with it; the server still refuses OTP sign-in to any account that has a password.
  const forcedOtp = query.method === 'otp';
  const otpAllowed = () => forcedOtp || appStore.get()?.modules?.otp_login === true;
  let activeTab = forcedOtp ? 'otp' : 'password';

  const tabs = document.createElement('div');
  tabs.className = 'auth-tabs';
  tabs.setAttribute('role', 'tablist');

  const tabPassword = document.createElement('button');
  tabPassword.type = 'button';
  tabPassword.className = 'auth-tab';
  tabPassword.textContent = t('auth.login.tab_password');
  tabPassword.setAttribute('role', 'tab');
  tabPassword.setAttribute('aria-selected', 'true');

  const tabOtp = document.createElement('button');
  tabOtp.type = 'button';
  tabOtp.className = 'auth-tab';
  tabOtp.textContent = t('auth.login.tab_otp');
  tabOtp.setAttribute('role', 'tab');
  tabOtp.setAttribute('aria-selected', 'false');

  tabs.append(tabPassword, tabOtp);

  // Form container
  const form = document.createElement('form');
  form.className = 'auth-form';

  const identifierField = document.createElement('div');
  identifierField.className = 'auth-field';
  const identifierLabel = document.createElement('label');
  identifierLabel.className = 'auth-field__label';
  identifierLabel.htmlFor = 'login-identifier';
  identifierLabel.textContent = t('auth.login.identifier_label');
  const identifierInput = document.createElement('input');
  identifierInput.id = 'login-identifier';
  identifierInput.className = 'auth-field__input';
  identifierInput.type = 'text';
  identifierInput.required = true;
  identifierInput.placeholder = t('auth.login.identifier_placeholder');
  identifierInput.setAttribute('aria-label', t('auth.login.identifier_label'));
  identifierField.append(identifierLabel, identifierInput);

  const EYE_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
    '<circle cx="12" cy="12" r="3"></circle>' +
    '</svg>';

  const EYE_OFF_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>' +
    '<line x1="1" y1="1" x2="23" y2="23"></line>' +
    '</svg>';

  const passwordField = document.createElement('div');
  passwordField.className = 'auth-field';
  const passwordLabel = document.createElement('label');
  passwordLabel.className = 'auth-field__label';
  passwordLabel.htmlFor = 'login-password';
  passwordLabel.textContent = t('auth.login.password_label');

  const passwordWrap = document.createElement('div');
  passwordWrap.className = 'auth-password-wrap';

  const passwordInput = document.createElement('input');
  passwordInput.id = 'login-password';
  passwordInput.className = 'auth-field__input';
  passwordInput.type = 'password';
  passwordInput.required = true;
  passwordInput.placeholder = t('auth.login.password_placeholder');
  passwordInput.setAttribute('aria-label', t('auth.login.password_label'));

  const togglePasswordBtn = document.createElement('button');
  togglePasswordBtn.type = 'button';
  togglePasswordBtn.className = 'auth-password-toggle';
  togglePasswordBtn.setAttribute('aria-label', t('auth.show_password'));
  togglePasswordBtn.title = t('auth.show_password');
  togglePasswordBtn.innerHTML = EYE_ICON_SVG;

  let isPasswordVisible = false;
  togglePasswordBtn.addEventListener('click', () => {
    isPasswordVisible = !isPasswordVisible;
    passwordInput.type = isPasswordVisible ? 'text' : 'password';
    const label = isPasswordVisible ? t('auth.hide_password') : t('auth.show_password');
    togglePasswordBtn.setAttribute('aria-label', label);
    togglePasswordBtn.title = label;
    togglePasswordBtn.innerHTML = isPasswordVisible ? EYE_OFF_ICON_SVG : EYE_ICON_SVG;
  });

  passwordWrap.append(passwordInput, togglePasswordBtn);
  passwordField.append(passwordLabel, passwordWrap);

  const errorDiv = document.createElement('div');
  errorDiv.className = 'text-sm text-danger';
  errorDiv.style.display = 'none';

  const submitBtn = Button({
    label: t('auth.login.submit_password'),
    variant: 'primary',
    type: 'submit',
  });

  function updateTabUi() {
    if (activeTab === 'password') {
      tabPassword.setAttribute('aria-selected', 'true');
      tabOtp.setAttribute('aria-selected', 'false');
      passwordField.style.display = 'flex';
      passwordInput.required = true;
      submitBtn.textContent = t('auth.login.submit_password');
    } else {
      tabPassword.setAttribute('aria-selected', 'false');
      tabOtp.setAttribute('aria-selected', 'true');
      passwordField.style.display = 'none';
      // WHY: display:none alone doesn't reliably exempt a field from the browser's native
      // constraint validation — a hidden-but-required password input silently blocks the form's
      // submit event from ever firing on the OTP tab.
      passwordInput.required = false;
      submitBtn.textContent = t('auth.login.submit_otp');
    }
  }

  tabPassword.addEventListener('click', () => {
    activeTab = 'password';
    updateTabUi();
  });

  tabOtp.addEventListener('click', () => {
    activeTab = 'otp';
    updateTabUi();
  });

  /** Hides the whole tab bar while OTP sign-in is off: one tab alone is not a choice. */
  function applyOtpAvailability() {
    const allowed = otpAllowed();
    tabs.hidden = !allowed;
    // WHY also display: `.auth-tabs { display: flex }` outranks the [hidden] attribute's UA style.
    tabs.style.display = allowed ? '' : 'none';
    if (!allowed && activeTab === 'otp') activeTab = 'password';
    updateTabUi();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorDiv.style.display = 'none';
    submitBtn.setLoading(true);

    const typed = identifierInput.value.trim();
    const isEmail = typed.includes('@');
    const identifier = isEmail ? typed : canonicalBdPhone(typed);
    const phone = isEmail ? null : identifier;
    const email = isEmail ? identifier : null;

    try {
      if (activeTab === 'password') {
        const password = passwordInput.value;
        // WHY only `identifier`: the server's `phone` field is pattern-checked, so something that is
        // neither an email nor a valid BD mobile number would come back as a validation error
        // instead of the plain "Incorrect credentials".
        const res = await loginWithPassword({ identifier, password });

        if (res.twoFactorRequired) {
          navigate(
            `/auth/2fa?challenge_token=${encodeURIComponent(res.challengeToken)}&enrolled=${Boolean(res.enrolled)}${redirectQuery}`
          );
          return;
        }

        if (res.success) {
          toast.success(t('auth.login.success'));
          navigate(landingPath(res.user));
        }
      } else {
        await sendOtp({ phone, email, purpose: 'LOGIN' });
        const identifierQuery = phone
          ? `phone=${encodeURIComponent(phone)}`
          : `email=${encodeURIComponent(email)}`;
        navigate(
          `/auth/otp?${identifierQuery}&purpose=LOGIN${forcedOtp ? '&method=otp' : ''}${redirectQuery}`
        );
      }
    } catch (err) {
      errorDiv.textContent = pickMessage(err) || err.message || t('common.error_generic');
      errorDiv.style.display = 'block';
    } finally {
      submitBtn.setLoading(false);
    }
  });

  form.append(identifierField, passwordField, errorDiv, submitBtn);

  // Footer / Register link
  const footer = document.createElement('div');
  footer.className = 'auth-footer';
  const noAccountSpan = document.createElement('span');
  noAccountSpan.textContent = `${t('auth.login.no_account')} `;
  const registerLink = document.createElement('a');
  registerLink.href = `/auth/register${redirectQueryFirst}`;
  registerLink.textContent = t('auth.login.register_link');

  footer.append(noAccountSpan, registerLink);

  card.append(header, tabs, form, footer);
  wrapper.append(card);
  container.append(wrapper);

  applyOtpAvailability();
  // The module map may arrive after this page renders, or change while it is open.
  const unsubscribeFlags = subscribeFeatureFlags(applyOtpAvailability);

  return () => {
    unsubscribeFlags();
  };
}
