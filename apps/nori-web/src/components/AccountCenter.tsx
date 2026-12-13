import { useEffect, useRef, useState } from 'react';
import type { ModelCatalogItem, Session } from '../api/client';
import { useI18n } from '../i18n';
import { Icon } from './Icon';
import { SettingsPanel } from './SettingsPanel';
import { ProviderSettings } from './ProviderSettings';
import { UsageDashboard } from './UsageOverview';

export function AccountCenter({ sessions = [], models = [], onClose }: {
  sessions?: Session[]; models?: ModelCatalogItem[]; onClose?: () => void;
}) {
  const { tr } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const tabs = [
    { icon: 'settings', label: tr('Preferences', '偏好设置') },
    { icon: 'sparkles', label: tr('Models', '模型') },
    { icon: 'graph', label: tr('Usage', '用量') },
  ] as const;
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal?.();
    return () => element.close?.();
  }, []);
  return <dialog className="preferences-modal" ref={dialog} aria-label={tr('Settings', '设置')} onCancel={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose?.(); }}>
    <div className="preferences-layout">
      <nav className="account-tabs" aria-label={tr('Settings sections', '设置分类')}>
        <strong>{tr('Settings', '设置')}</strong>
        {tabs.map(({ icon, label }, i) => <button key={icon} className={tab === i ? 'active' : ''} aria-pressed={tab === i} onClick={() => setTab(i)}><Icon name={icon} size={16}/>{label}</button>)}
      </nav>
      <button className="btn-icon preferences-close" aria-label={tr('Close', '关闭')} onClick={onClose}><Icon name="close" size={18}/></button>
      <div className="preferences-scroll">
        <h1>{tabs[tab]?.label}</h1>
        <div hidden={tab !== 0}><SettingsPanel /></div>
        {tab === 1 && <ProviderSettings/>}
        {tab === 2 && <UsageDashboard sessions={sessions} models={models}/>}
      </div>
    </div>
  </dialog>;
}
