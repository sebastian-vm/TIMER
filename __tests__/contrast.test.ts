import { palettes } from '@/theme/colors';

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe('contraste WCAG AA (4.5:1)', () => {
  for (const [name, p] of Object.entries(palettes)) {
    it(`${name}: texto sobre fondo y superficie`, () => {
      expect(ratio(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(p.textMuted, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: texto sobre el color de cada fase`, () => {
      for (const c of Object.values(p.phase)) expect(ratio(p.onPhase, c)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
