/**
 * PlatformSubnav.ts — Reusable Navigation Tab Strip for the Super Admin Platform suite.
 *
 * Connects the core platform governance surfaces:
 * 1. Module Toggles (/admin/platform/modules)
 * 1b. Page Availability (/admin/platform/pages) — sits beside Modules, not under it: a module
 *     gates a CAPABILITY, a page toggle gates VISIBILITY, and the two are not the same switch.
 * 2. Theme Studio (/admin/platform/theme)
 * 3. Integrations (/admin/platform/integrations)
 * 4. API Keys & Developer Portal (/admin/platform/api-keys)
 * 5. Platform Settings (/admin/platform/settings)
 * 6. Language & Default Locale (/admin/platform/language)
 * 7. Popup Genie Effect (/admin/platform/genie)
 * 7b. Delivery Charge (/admin/platform/delivery)
 * 7c. Manual Operations (/admin/platform/operations)
 * 7d. Legal Documents (/admin/platform/legal)
 * 8. Personalized Feed (/admin/platform/recommendations)
 * 9. Guided Experience (/admin/platform/guided-experience)
 */

import { getLanguage } from '../../services/i18n.ts';
import { navItemIcon } from './FinanceSubnav.ts';
import type { SubnavOptions, SubnavTab } from './FinanceSubnav.ts';

export function PlatformSubnav({ activeKey = 'integrations', navigate = null }: SubnavOptions = {}): HTMLElement {
  const isBn = getLanguage() === 'bn';
  const normalizedActiveKey = String(activeKey || '').replace(/-/g, '_').toLowerCase();

  const tabs: SubnavTab[] = [
    { key: 'modules', label: isBn ? 'মডিউল টগল' : 'Module Toggles', href: '/admin/platform/modules', icon: navItemIcon('admin.platform.modules') },
    { key: 'pages', label: isBn ? 'পেজ উপলব্ধতা' : 'Page Availability', href: '/admin/platform/pages', icon: navItemIcon('admin.platform.pages') },
    { key: 'theme', label: isBn ? 'থিম স্টুডিও' : 'Theme Studio', href: '/admin/platform/theme', icon: navItemIcon('admin.platform.theme') },
    { key: 'integrations', label: isBn ? 'ইন্টিগ্রেশন' : 'Integrations', href: '/admin/platform/integrations', icon: navItemIcon('admin.platform.integrations') },
    { key: 'apikeys', label: isBn ? 'এপিআই কী' : 'API Keys', href: '/admin/platform/api-keys', icon: navItemIcon('admin.platform.apikeys') },
    { key: 'settings', label: isBn ? 'প্ল্যাটফর্ম সেটিংস' : 'Settings', href: '/admin/platform/settings', icon: navItemIcon('admin.platform.settings') },
    { key: 'language', label: isBn ? 'ভাষা' : 'Language', href: '/admin/platform/language', icon: navItemIcon('admin.platform.language') },
    { key: 'genie', label: isBn ? 'পপআপ ইফেক্ট' : 'Popup Effect', href: '/admin/platform/genie', icon: navItemIcon('admin.platform.genie') },
    { key: 'delivery', label: isBn ? 'ডেলিভারি চার্জ' : 'Delivery Charge', href: '/admin/platform/delivery', icon: navItemIcon('admin.platform.delivery') },
    { key: 'operations', label: isBn ? 'ম্যানুয়াল অপারেশন' : 'Manual Operations', href: '/admin/platform/operations', icon: navItemIcon('admin.platform.operations') },
    { key: 'legal', label: isBn ? 'আইনি নথি' : 'Legal Documents', href: '/admin/platform/legal', icon: navItemIcon('admin.platform.legal') },
    { key: 'recommendations', label: isBn ? 'পার্সোনালাইজড ফিড' : 'Personalized Feed', href: '/admin/platform/recommendations', icon: navItemIcon('admin.platform.recommendations') },
    { key: 'guidance', label: isBn ? 'নির্দেশনার ফলাফল' : 'Guided Experience', href: '/admin/platform/guided-experience', icon: navItemIcon('admin.platform.guided_experience') },
  ];

  const nav = document.createElement('nav');
  nav.className = 'platform-subnav';
  nav.setAttribute('aria-label', isBn ? 'প্ল্যাটফর্ম নেভিগেশন' : 'Platform Navigation');

  nav.innerHTML = `
    <div class="platform-subnav__track">
      ${tabs
        .map((tab) => {
          const isActive =
            tab.key === normalizedActiveKey ||
            tab.key === activeKey ||
            (tab.key === 'apikeys' && (normalizedActiveKey === 'api_keys' || activeKey === 'api-keys'));

          return `
            <a
              href="${tab.href}"
              class="platform-subnav__tab ${isActive ? 'platform-subnav__tab--active' : ''}"
              aria-current="${isActive ? 'page' : 'false'}"
            >
              <span class="platform-subnav__tab-icon" aria-hidden="true">${tab.icon}</span>
              <span class="platform-subnav__tab-label">${tab.label}</span>
            </a>
          `;
        })
        .join('')}
    </div>
  `;

  if (typeof navigate === 'function' && typeof nav.querySelectorAll === 'function') {
    nav.querySelectorAll<HTMLAnchorElement>('.platform-subnav__tab').forEach((tabEl) => {
      tabEl.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const href = tabEl.getAttribute('href');
        if (href) {
          navigate(href);
        }
      });
    });
  }

  return nav;
}

export default PlatformSubnav;
