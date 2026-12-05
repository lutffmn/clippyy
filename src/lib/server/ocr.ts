import { MAX_OCR_CHARS } from './security';

// Visual deterrent only: jitter and noise make screenshot OCR and casual
// transcription less reliable. It is not a confidentiality control.
export function renderOcrSvg(content: string): string {
  const chars = Array.from(content).slice(0, MAX_OCR_CHARS);
  let seed = 17;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const escape = (value: string) =>
    value.replace(/[&<>"']/g, (char) => {
      switch (char) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&apos;';
      }
    });

  const lines: string[] = [];
  let y = 28;
  let column = 0;
  for (const char of chars) {
    if (char === '\n') {
      y += 22;
      column = 0;
      if (y > 900) break;
      continue;
    }
    const x = 18 + column * 8.4;
    const dy = y + (random() * 4 - 2);
    const angle = (random() * 10 - 5).toFixed(2);
    const size = (12 + random() * 3).toFixed(1);
    const fill = ['#171916', '#2e312c', '#4a4d46'][Math.floor(random() * 3)];
    lines.push(
      `<text x="${x.toFixed(1)}" y="${dy.toFixed(1)}" transform="rotate(${angle} ${x.toFixed(1)} ${dy.toFixed(1)})" font-size="${size}" fill="${fill}" font-family="monospace" xml:space="preserve">${escape(char)}</text>`
    );
    column += 1;
  }

  const noise: string[] = [];
  for (let index = 0; index < 24; index += 1) {
    const x1 = (random() * 700).toFixed(1);
    const y1 = (random() * 900).toFixed(1);
    const x2 = (random() * 700).toFixed(1);
    const y2 = (random() * 900).toFixed(1);
    noise.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a9a49a" stroke-width="${(random() * 1.4).toFixed(2)}" opacity="0.35" />`
    );
  }

  const height = Math.max(60, Math.min(940, y + 20));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 ${height}" width="100%" height="${height}" role="img" aria-label="Anti-OCR rendered slip"><rect width="700" height="${height}" fill="#fbf9f4" />${noise.join('')}${lines.join('')}</svg>`;
}
