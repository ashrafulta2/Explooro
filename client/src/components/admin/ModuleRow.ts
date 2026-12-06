/**
 * ModuleRow.ts — Individual module card row with optimistic toggle, targeting and settings (Prompt 3.2).
 */

import { Switch } from '../ui/Switch.ts';
import { Button } from '../ui/Button.ts';
import { Badge } from '../ui/Badge.ts';
import { confirmDialogWithReason } from '../ui/ConfirmDialog.ts';
import { openModuleSettingsDrawer } from './ModuleSettingsDrawer.ts';
import { openModuleTargetingDrawer } from './ModuleTargetingDrawer.ts';
import { t, getLanguage } from '../../services/i18n.ts';
import type { PlatformModule } from './ModuleSettingsDrawer.ts';
import { formatRelativeTime } from '../../services/format.ts';
import { ICONS } from '../ui/icons.ts';

export interface ModuleRowOptions {
  module: PlatformModule;
  isSuperAdmin?: boolean;
  /** Persists a toggle; the row passes its switch so the caller can revert it on a refusal. */
  onToggle: (module: PlatformModule, enabled: boolean, reason: string, force: boolean, control: ReturnType<typeof Switch>) => Promise<unknown>;
  onRefresh?: () => void;
}

export function ModuleRow({
  module,
  isSuperAdmin = false,
  onToggle,
  onRefresh,
}: ModuleRowOptions): HTMLDivElement {
  const isBn = getLanguage() === 'bn';
  const label = isBn ? (module.label_bn || module.label_en) : (module.label_en || module.label_bn);
  const description = isBn ? (module.description_bn || module.description_en) : (module.description_en || module.description_bn);

  const row = document.createElement('div');
  row.className = 'module-row';
  row.dataset.moduleKey = module.key;

  // Main Info Column
  const main = document.createElement('div');
  main.className = 'module-row__main';

  const header = document.createElement('div');
  header.className = 'module-row__header';

  const labelEl = document.createElement('span');
  labelEl.className = 'module-row__label';
  labelEl.textContent = label;

  header.append(labelEl);

  if (module.risk_of_disabling === 'CRITICAL') {
    const riskBadge = Badge({ label: isBn ? 'গুরুত্বপূর্ণ' : 'Critical', variant: 'danger' });
    header.append(riskBadge);
  }

  const descEl = document.createElement('p');
  descEl.className = 'module-row__desc';
  descEl.textContent = description || '';

  const metaEl = document.createElement('div');
  metaEl.className = 'module-row__meta';

  if (module.last_reason) {
    metaEl.textContent = `${isBn ? 'সর্বশেষ কারণ' : 'Last reason'}: "${module.last_reason}"`;
  } else if (module.updated_at) {
    const timeAgo = formatRelativeTime(new Date(module.updated_at).getTime(), { lang: isBn ? 'bn' : 'en' });
    metaEl.textContent = t('modules.changed_by', { time: timeAgo, actor: module.updated_by ? `Admin #${module.updated_by}` : 'Admin' });
  } else {
    metaEl.textContent = t('modules.never_changed');
  }

  main.append(header, descEl, metaEl);

  // Actions Column
  const actions = document.createElement('div');
  actions.className = 'module-row__actions';

  // Targeting Indicator Badge
  const ruleCount = (module.targeting_rules || []).length;
  if (ruleCount > 0) {
    const targetBadge = document.createElement('button');
    targetBadge.type = 'button';
    targetBadge.className = 'module-row__target-badge';
    // WHY the shared SVG set, not an emoji: an emoji draws in its own colours and size per OS and
    // ignores the theme, so it stood out next to the switch. These follow currentColor.
    targetBadge.innerHTML = `${ICONS.target}<span>${t('modules.targeting_badge', { count: ruleCount })}</span>`;
    targetBadge.addEventListener('click', () => {
      openModuleTargetingDrawer({ module, trigger: targetBadge, onSuccess: onRefresh });
    });
    actions.append(targetBadge);
  } else if (isSuperAdmin) {
    const addTargetBtn = document.createElement('button');
    addTargetBtn.type = 'button';
    addTargetBtn.className = 'module-row__btn-icon';
    addTargetBtn.title = isBn ? 'টার্গেটিং কনফিগার' : 'Configure Targeting';
    addTargetBtn.setAttribute('aria-label', isBn ? 'টার্গেটিং কনফিগার' : 'Configure Targeting');
    addTargetBtn.innerHTML = ICONS.target;
    addTargetBtn.addEventListener('click', () => {
      openModuleTargetingDrawer({ module, trigger: addTargetBtn, onSuccess: onRefresh });
    });
    actions.append(addTargetBtn);
  }

  // Settings Button (if sub_settings_schema is present)
  if (module.settings_schema) {
    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'module-row__btn-icon';
    settingsBtn.title = t('modules.settings_btn');
    settingsBtn.setAttribute('aria-label', t('modules.settings_btn'));
    settingsBtn.innerHTML = ICONS.platform;
    settingsBtn.addEventListener('click', () => {
      openModuleSettingsDrawer({ module, trigger: settingsBtn, onSuccess: onRefresh });
    });
    actions.append(settingsBtn);
  }

  // Dedicated Page Link (e.g. /admin/finance/subscriptions)
  const primaryRoute = (module.affected_routes && module.affected_routes[0]) || (module.key === 'subscription_fees' ? '/admin/finance/subscriptions' : null);
  if (primaryRoute) {
    const routeBtn = document.createElement('a');
    routeBtn.href = `#${primaryRoute}`;
    routeBtn.className = 'module-row__btn-icon';
    routeBtn.title = isBn ? 'সংশ্লিষ্ট পেজে যান' : 'Go to dedicated page';
    routeBtn.setAttribute('aria-label', isBn ? 'সংশ্লিষ্ট পেজে যান' : 'Go to dedicated page');
    routeBtn.innerHTML = ICONS.external_link;
    actions.append(routeBtn);
  }

  // State Switch
  const switchControl = Switch({
    checked: Boolean(module.is_enabled),
    disabled: !isSuperAdmin,
    onChange: async (newChecked) => {
      if (!isSuperAdmin) {
        switchControl.revert();
        return;
      }

      if (!newChecked) {
        // Toggling OFF requires mandatory reason
        const result = await confirmDialogWithReason({
          title: t('modules.confirm_disable_title', { name: label }),
          description: t('modules.confirm_disable_desc'),
          reasonRequired: true,
          reasonLabel: t('modules.reason_label'),
          reasonHint: t('modules.reason_hint'),
          trigger: switchControl,
        });

        if (!result || !result.confirmed || !result.reason || result.reason.trim().length < 10) {
          switchControl.revert();
          return;
        }

        switchControl.setPending(true);
        try {
          await onToggle(module, false, result.reason.trim(), false, switchControl);
        } catch {
          switchControl.revert();
        } finally {
          switchControl.setPending(false);
        }
      } else {
        // Toggling ON is immediate
        switchControl.setPending(true);
        try {
          await onToggle(module, true, 'Enabled by administrator', false, switchControl);
        } catch {
          switchControl.revert();
        } finally {
          switchControl.setPending(false);
        }
      }
    },
  });

  actions.append(switchControl);
  row.append(main, actions);

  return row;
}
