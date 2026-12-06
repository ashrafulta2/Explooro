/**
 * FinanceSubnav.ts — Reusable Navigation Tab Strip for the Super Admin Finance suite.
 *
 * Connects all 7 core platform financial surfaces:
 * Overview, Ledger, Escrow Holdings, Payout Queue, Profit Splits, B2B Escrow, and Subscriptions.
 */

import { t } from '../../services/i18n.ts';
import { ICONS, ITEM_ICON_NAMES } from '../ui/icons.ts';

// WHY the sidebar's own icon for each tab: a tab and the sidebar item that opens the same page
// must show the same glyph, and both must be the app's line icons (they follow the theme colour),
// never emoji, which render in each OS's colour font and look like a different product.
export function navItemIcon(navKey: string): string {
  return ICONS[ITEM_ICON_NAMES[navKey] ?? ''] ?? '';
}

export interface SubnavTab {
  key: string;
  label: string;
  href: string;
  icon: string;
}

export interface SubnavOptions {
  /** The tab to highlight; `api-keys` and `api_keys` are the same key. */
  activeKey?: string;
  /** Called with a tab's href on a plain left-click, so the SPA router handles it. */
  navigate?: ((href: string) => void) | null;
}

export function FinanceSubnav({ activeKey = 'splits', navigate = null }: SubnavOptions = {}): HTMLElement {
  const normalizedActiveKey = String(activeKey || '').replace(/-/g, '_');

  const tabs: SubnavTab[] = [
    { key: 'overview', label: t('finance_subnav.overview'), href: '/admin/finance', icon: navItemIcon('admin.finance.overview') },
    { key: 'ledger', label: t('finance_subnav.ledger'), href: '/admin/finance/ledger', icon: navItemIcon('admin.finance.ledger') },
    { key: 'escrow', label: t('finance_subnav.escrow'), href: '/admin/finance/escrow', icon: navItemIcon('admin.finance.escrow') },
    { key: 'payouts', label: t('finance_subnav.payouts'), href: '/admin/finance/payouts', icon: navItemIcon('admin.finance.payouts') },
    { key: 'splits', label: t('finance_subnav.splits'), href: '/admin/finance/splits', icon: navItemIcon('admin.finance.splits') },
    { key: 'b2b_escrow', label: t('finance_subnav.b2b_escrow'), href: '/admin/finance/b2b-escrow', icon: navItemIcon('admin.finance.b2b_escrow') },
    { key: 'subscriptions', label: t('finance_subnav.subscriptions'), href: '/admin/finance/subscriptions', icon: navItemIcon('admin.finance.subscriptions') },
  ];

  const nav = document.createElement('nav');
  nav.className = 'finance-subnav';
  nav.setAttribute('aria-label', t('finance_subnav.aria_label'));

  nav.innerHTML = `
    <div class="finance-subnav__track">
      ${tabs
        .map((tab) => {
          const isActive = tab.key === normalizedActiveKey || tab.key === activeKey;
          return `
            <a
              href="${tab.href}"
              class="finance-subnav__tab ${isActive ? 'finance-subnav__tab--active' : ''}"
              aria-current="${isActive ? 'page' : 'false'}"
            >
              <span class="finance-subnav__tab-icon" aria-hidden="true">${tab.icon}</span>
              <span class="finance-subnav__tab-label">${tab.label}</span>
            </a>
          `;
        })
        .join('')}
    </div>
  `;

  if (typeof navigate === 'function' && typeof nav.querySelectorAll === 'function') {
    nav.querySelectorAll<HTMLAnchorElement>('.finance-subnav__tab').forEach((tabEl) => {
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
