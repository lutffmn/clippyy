import { describe, expect, it } from 'vitest';
import { renderOcrSvg } from './ocr';

describe('anti-OCR rendering', () => {
  it('produces an SVG instead of selectable article text', () => {
    const svg = renderOcrSvg('# Hello\n\nworld');
    expect(svg).toContain('<svg');
    expect(svg).toContain('>w</text>');
    expect(svg).toContain('<line');
  });

  it('escapes hostile content before embedding it in SVG', () => {
    const svg = renderOcrSvg('<script>alert(1)</script>"\'');
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;');
    expect(svg).toContain('&gt;');
    expect(svg).toContain('&quot;');
    expect(svg).toContain('&apos;');
  });
});
