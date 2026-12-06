import { describe, expect, it, vi } from 'vitest';

describe('capture shield', () => {
  /**
   * @param {Map<string, (...args: any[]) => void>} map
   * @param {string} name
   */
  function fire(map, name) {
    const handler = map.get(name);
    if (!handler) throw new Error(`missing ${name}`);
    handler();
  }

  it('blanks on focus loss and restores on return', async () => {
    /** @type {{ document: Map<string, (...args: any[]) => void>, window: Map<string, (...args: any[]) => void> }} */
    const listeners = { document: new Map(), window: new Map() };
    /** @type {{ dataset: Record<string, string | undefined> }} */
    const html = { dataset: {} };
    /** @type {{ dataset: Record<string, string | undefined>, addEventListener: (...args: any[]) => void }} */
    const area = { dataset: {}, addEventListener() {} };
    const doc = {
      documentElement: html,
      hidden: false,
      querySelectorAll: () => [area],
      /**
       * @param {string} type
       * @param {(...args: any[]) => void} fn
       */
      addEventListener(type, fn) {
        listeners.document.set(type, fn);
      }
    };
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', {
      /**
       * @param {string} type
       * @param {(...args: any[]) => void} fn
       */
      addEventListener(type, fn) {
        listeners.window.set(type, fn);
      }
    });
    vi.resetModules();
    await import('../../static/guards.js');

    fire(listeners.window, 'blur');
    expect(html.dataset.captureShield).toBe('1');
    expect(area.dataset.hiddenForCapture).toBe('1');

    fire(listeners.window, 'focus');
    expect(html.dataset.captureShield).toBeUndefined();
    expect(area.dataset.hiddenForCapture).toBeUndefined();

    doc.hidden = true;
    fire(listeners.document, 'visibilitychange');
    expect(html.dataset.captureShield).toBe('1');

    doc.hidden = false;
    fire(listeners.document, 'visibilitychange');
    expect(html.dataset.captureShield).toBeUndefined();

    fire(listeners.window, 'beforeprint');
    expect(html.dataset.captureShield).toBe('1');
    fire(listeners.window, 'afterprint');
    expect(html.dataset.captureShield).toBeUndefined();

    vi.unstubAllGlobals();
  });
});
