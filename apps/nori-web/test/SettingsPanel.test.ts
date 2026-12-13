import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, type ConfigResponse } from '../src/api/client';
import { AccountCenter } from '../src/components/AccountCenter';
import { SettingsPanel } from '../src/components/SettingsPanel';
import { I18nProvider } from '../src/i18n';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];

beforeEach(() => {
  localStorage.setItem('nori-ui-language', 'en');
  vi.spyOn(api, 'updateConfig').mockResolvedValue({});
});

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => { root.unmount(); });
  }
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('SettingsPanel Loop / Goal settings', () => {
  it('loads and saves goal_background_idle_minutes with default 5', async () => {
    const updateConfig = vi.mocked(api.updateConfig);
    const { container } = await renderSettings({
      loop_control: { max_steps_per_turn: 10, goal_max_turns: 3 },
    });

    const idle = container.querySelector<HTMLInputElement>(
      '[aria-label="Goal background idle minutes"]',
    );
    expect(idle).not.toBeNull();
    expect(idle?.value).toBe('5');

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(idle, '8');
      idle?.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      saveButton(container).click();
      await Promise.resolve();
    });
    await vi.waitFor(() => { expect(updateConfig).toHaveBeenCalled(); });
    expect(updateConfig).toHaveBeenCalledWith(expect.objectContaining({
      loop_control: expect.objectContaining({
        max_steps_per_turn: 10,
        goal_max_turns: 3,
        goal_background_idle_minutes: 8,
      }),
    }));
  });

  it('persists 0 as disable-timeout for goal background idle', async () => {
    const updateConfig = vi.mocked(api.updateConfig);
    const { container } = await renderSettings({
      loop_control: { goal_background_idle_minutes: 0 },
    });
    const idle = container.querySelector<HTMLInputElement>(
      '[aria-label="Goal background idle minutes"]',
    );
    expect(idle?.value).toBe('0');

    await act(async () => {
      saveButton(container).click();
      await Promise.resolve();
    });
    await vi.waitFor(() => { expect(updateConfig).toHaveBeenCalled(); });
    expect(updateConfig).toHaveBeenCalledWith(expect.objectContaining({
      loop_control: expect.objectContaining({
        goal_background_idle_minutes: 0,
      }),
    }));
  });
});

describe('SettingsPanel provider separation', () => {
  it('keeps provider controls out of preferences and uses a settings-only save action', async () => {
    const { container } = await renderSettings({});

    expect(container.querySelector('[aria-label="Configured provider"]')).toBeNull();
    expect(container.querySelector('[aria-label="Provider ID"]')).toBeNull();
    expect(container.querySelector('[aria-label="Online preset"]')).toBeNull();
    expect(saveButton(container).textContent).toBe('Save settings');
  });
});

describe('AccountCenter', () => {
  it('offers settings, models and usage without a vault or embedding connection', async () => {
    vi.spyOn(api, 'getConfig').mockResolvedValue({});
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    roots.push(root);

    await act(async () => {
      root.render(createElement(I18nProvider, null, createElement(AccountCenter)));
    });
    await vi.waitFor(() => {
      expect(container.querySelector('.account-tabs button.active')?.textContent).toContain('Preferences');
    });

    expect(container.textContent).not.toMatch(/Memory|embedding|vault/i);
    expect(container.querySelectorAll('input[type=color]').length).toBeGreaterThanOrEqual(4);
    const usage = Array.from(container.querySelectorAll<HTMLButtonElement>('.account-tabs button')).find(b => b.textContent === 'Usage');
    await act(async () => { usage?.click(); });
    expect(container.textContent).toContain('Tokens');
  });
});

async function renderSettings(config: ConfigResponse) {
  vi.spyOn(api, 'getConfig').mockResolvedValue(config);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(createElement(I18nProvider, null, createElement(SettingsPanel)));
  });
  await vi.waitFor(() => { expect(saveButton(container).disabled).toBe(false); });
  return { container };
}

function saveButton(container: HTMLElement) {
  const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
    .find(item => item.textContent === 'Save settings');
  if (!button) throw new Error('Missing save button');
  return button;
}

async function enterValue(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
  });
}
