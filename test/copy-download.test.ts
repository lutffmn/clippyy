import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('../static/copy.js', import.meta.url), 'utf8');

class FakeElement {
  attributes: Record<string, string>;
  textContent: string;
  href = '';
  download = '';
  clicked = false;
  removed = false;

  constructor(attributes: Record<string, string> = {}, textContent = '') {
    this.attributes = attributes;
    this.textContent = textContent;
  }

  closest(selector: string) {
    const name = selector.slice(1, -1);
    return name in this.attributes ? this : null;
  }

  getAttribute(name: string) {
    return this.attributes[name] ?? null;
  }

  querySelector() {
    return null;
  }

  click() {
    this.clicked = true;
  }

  remove() {
    this.removed = true;
  }
}

function setup() {
  const listeners: Record<string, Array<(event: { target: FakeElement }) => void>> = {};
  const elements = new Map<string, FakeElement>();
  const created: FakeElement[] = [];
  const blobs: Blob[] = [];
  const revoked: string[] = [];

  const context = {
    document: {
      addEventListener(type: string, handler: (event: { target: FakeElement }) => void) {
        (listeners[type] ??= []).push(handler);
      },
      getElementById(id: string) {
        return elements.get(id) ?? null;
      },
      createElement() {
        const element = new FakeElement();
        created.push(element);
        return element;
      },
      body: {
        append() {}
      }
    },
    Element: FakeElement,
    Blob,
    URL: {
      createObjectURL(blob: Blob) {
        blobs.push(blob);
        return `blob:fake/${blobs.length}`;
      },
      revokeObjectURL(url: string) {
        revoked.push(url);
      }
    },
    navigator: { clipboard: { writeText: async () => {} } },
    window: { setTimeout: () => 0 }
  };

  vm.runInNewContext(source, context);

  return {
    elements,
    created,
    blobs,
    revoked,
    click(target: FakeElement) {
      for (const handler of listeners.click ?? []) handler({ target });
    }
  };
}

describe('receipt download', () => {
  it('downloads a text file containing both the link and the edit key', async () => {
    const dom = setup();
    dom.elements.set('slip-url', new FakeElement({}, '  http://127.0.0.1:4187/p/Abc_123  '));
    dom.elements.set('edit-key', new FakeElement({}, '  secret-key  '));

    dom.click(new FakeElement({ 'data-download-receipt': '' }));

    expect(dom.blobs).toHaveLength(1);
    const text = await dom.blobs[0].text();
    expect(text).toContain('http://127.0.0.1:4187/p/Abc_123');
    expect(text).toContain('secret-key');

    const anchor = dom.created[0];
    expect(anchor.download).toBe('clippyy-Abc_123.txt');
    expect(anchor.href).toBe('blob:fake/1');
    expect(anchor.clicked).toBe(true);
    expect(anchor.removed).toBe(true);
    expect(dom.revoked).toEqual(['blob:fake/1']);
  });

  it('does nothing when either value is missing', () => {
    const dom = setup();
    dom.elements.set('slip-url', new FakeElement({}, 'http://127.0.0.1/p/abc'));
    dom.elements.set('edit-key', new FakeElement({}, '   '));

    dom.click(new FakeElement({ 'data-download-receipt': '' }));

    expect(dom.blobs).toHaveLength(0);
    expect(dom.created).toHaveLength(0);
  });
});
