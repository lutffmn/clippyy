import { describe, expect, it, vi } from 'vitest';

describe('capture shield', () => {
  /**
   * @param {Map<string, (...args: any[]) => void>} map
   * @param {string} name
   * @param {any} [event]
   */
  function fire(map, name, event) {
    const handler = map.get(name);
    if (!handler) throw new Error(`missing ${name}`);
    handler(event);
  }

  /**
   * Loads guards.js against a minimal DOM stub.
   * @param {{ getDisplayMedia?: (...args: any[]) => any }} [mediaDevices]
   */
  async function setup(mediaDevices) {
    /** @type {{ document: Map<string, (...args: any[]) => void>, window: Map<string, (...args: any[]) => void> }} */
    const listeners = { document: new Map(), window: new Map() };
    /** @type {any[]} */
    const appended = [];
    /** @type {any} */
    const html = { dataset: {} };
    /** @type {any} */
    const area = {
      dataset: {},
      className: '',
      get classList() { return { add(c) { this.className += ' ' + c; } }; },
      querySelector(s) { if (s === '.capture-shield') return null; return undefined; },
      addEventListener() {}
    };

    /**
     * @param {string} tag
     */
    const createElement = (tag) => {
      /** @type {{ tag: string, className: string, child?: any, setAttribute: (name: string, value: string) => void, append: (node: any) => void }} */
      const element = {
        tag,
        className: '',
        setAttribute(name, value) {
          Reflect.set(element, name, value);
        },
        append(node) {
          element.child = node;
        }
      };
      return element;
    };

    /** @type {any} */
    const doc = {
      documentElement: html,
      hidden: false,
      querySelector: () => null,
      querySelectorAll: () => [area],
      createElement,
      body: {
        /** @param {any} node */
        append(node) {
          appended.push(node);
        }
      },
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
    vi.stubGlobal('navigator', mediaDevices ? { mediaDevices } : {});
    vi.resetModules();
    await import('../../static/guards.js');

    return { listeners, appended, html, area, doc };
  }

  it('locks from blur and stays locked until reload', async () => {
    const { listeners, appended, html, area, doc } = await setup();

    fire(listeners.window, 'blur');
    expect(html.dataset.captureShield).toBe('1');
    expect(area.dataset.hiddenForCapture).toBe('1');
    expect(appended).toHaveLength(1);
    expect(appended[0].className).toBe('capture-shield');
    expect(appended[0].child.textContent).toContain('Reload');

    const contextEvent = { preventDefault: vi.fn() };
    fire(listeners.document, 'contextmenu', contextEvent);
    expect(contextEvent.preventDefault).toHaveBeenCalled();

    expect(listeners.window.has('focus')).toBe(false);
    expect(listeners.window.has('afterprint')).toBe(false);
    expect(listeners.document.has('keyup')).toBe(false);

    doc.hidden = true;
    fire(listeners.document, 'visibilitychange');
    expect(html.dataset.captureShield).toBe('1');

    doc.hidden = false;
    fire(listeners.document, 'visibilitychange');
    expect(html.dataset.captureShield).toBe('1');
    expect(appended).toHaveLength(1);

    fire(listeners.window, 'beforeprint');
    expect(html.dataset.captureShield).toBe('1');
    expect(appended).toHaveLength(1);

    vi.unstubAllGlobals();
  });

  it('locks when the pointer leaves the document, even while focus is kept', async () => {
    const { listeners, appended, html } = await setup();

    expect(html.dataset.captureShield).toBeUndefined();
    fire(listeners.document, 'mouseleave', { relatedTarget: null });
    expect(html.dataset.captureShield).toBe('1');
    expect(appended).toHaveLength(1);

    vi.unstubAllGlobals();
  });

  it('ignores pointer moves that stay inside the document', async () => {
    const { listeners, html } = await setup();

    fire(listeners.document, 'pointerleave', { relatedTarget: {} });
    expect(html.dataset.captureShield).toBeUndefined();

    vi.unstubAllGlobals();
  });

  it('locks before starting an in-browser screen capture', async () => {
    const getDisplayMedia = vi.fn().mockResolvedValue('stream');
    const { html, appended } = await setup({ getDisplayMedia });

    const stream = await globalThis.navigator.mediaDevices.getDisplayMedia({ video: true });
    expect(stream).toBe('stream');
    expect(getDisplayMedia).toHaveBeenCalledWith({ video: true });
    expect(html.dataset.captureShield).toBe('1');
    expect(appended).toHaveLength(1);

    vi.unstubAllGlobals();
  });
});
