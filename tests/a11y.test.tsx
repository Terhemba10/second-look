// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { StoreProvider } from '../src/lib/state';

beforeAll(() => {
  vi.stubGlobal('fetch', async () => Response.json({ cases: [], people: [], email: null, ai: false }));
  window.scrollTo = () => {};
  HTMLDialogElement.prototype.close ??= () => {};
});
afterEach(cleanup);

const page = (path: string) => render(<MemoryRouter initialEntries={[path]}><StoreProvider><App /></StoreProvider></MemoryRouter>);

describe('accessibility', () => {
  for (const path of ['/', '/check', '/cases', '/trusted', '/learn', '/help', '/after-loss', '/settings', '/privacy', '/terms', '/sign-in', '/result', '/about', '/history/none']) {
    it(`${path} has labelled controls and sound structure`, async () => {
      const { container } = page(path);
      await screen.findAllByRole('heading', { level: 1 });
      await new Promise((r) => setTimeout(r, 20));
      // Contrast needs real layout, so it is tested from the colour tokens below.
      const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
      expect(result.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    });
  }

  it('can be used with a keyboard: every control is a native focusable element', () => {
    const { container } = page('/');
    for (const el of container.querySelectorAll('button, a[href], input, textarea, select')) {
      expect(el.getAttribute('tabindex')).not.toBe('-1');
    }
    expect(container.querySelector('a.skip')?.getAttribute('href')).toBe('#content');
    expect(screen.getAllByRole('link', { name: 'Second Look home' }).length).toBeGreaterThan(0);
  });
});

describe('contrast (WCAG AA)', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const block = (re: RegExp) => Object.fromEntries([...re.exec(css)![1].matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const light = block(/:root \{([^}]+)\}/);
  const dark = { ...light, ...block(/:root\[data-theme='dark'\] \{([^}]+)\}/) };

  const resolve = (t: Record<string, string>, v: string): string => (v.startsWith('var(') ? resolve(t, t[v.slice(6, -1)]) : v);
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

  const text = [['text', 'bg'], ['text', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['text', 'tint'], ['muted', 'tint'], ['primary', 'bg'], ['primary', 'surface'], ['on-primary', 'primary'], ['text', 'mark'], ['text', 'stop-bg'], ['text', 'caution-bg'], ['stop-line', 'surface'], ['stop-line', 'stop-bg'], ['caution-line', 'caution-bg'], ['caution-line', 'surface'], ['low-line', 'low-bg'], ['low-line', 'surface'], ['on-navy', 'navy'], ['on-navy', 'navy-hover'], ['on-navy', 'navy-active'], ['on-primary', 'primary-hover'], ['text', 'bg-2'], ['muted', 'bg-2'], ['primary', 'bg-2'], ['on-bubble-me', 'bubble-me'], ['navy', 'mint']];
  const controls = [['control-line', 'surface'], ['control-line', 'bg'], ['primary', 'tint'], ['control-line', 'bg-2']];

  for (const [name, tokens] of [['light', light], ['dark', dark]] as const) {
    it(`${name} theme`, () => {
      const at = (k: string) => resolve(tokens, tokens[k]);
      for (const [fg, bg] of text) expect(ratio(at(fg), at(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      for (const [fg, bg] of controls) expect(ratio(at(fg), at(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
  }
});
