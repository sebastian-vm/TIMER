import { countdownToSpeak } from '@/domain/countdown';

describe('countdownToSpeak', () => {
  const s = { fromSec: 5, inRest: true };
  it('dice 5..1 una sola vez por fase', () => {
    const spoken = new Set<string>();
    const said: number[] = [];
    for (const sec of [8, 6, 5, 5, 4, 3, 3, 2, 1, 0]) {
      const n = countdownToSpeak('work', 1, sec, s, spoken);
      if (n !== null) said.push(n);
    }
    expect(said).toEqual([5, 4, 3, 2, 1]);
  });
  it('respeta el segundo configurado', () => {
    expect(countdownToSpeak('work', 0, 4, { fromSec: 3, inRest: true }, new Set())).toBeNull();
    expect(countdownToSpeak('work', 0, 3, { fromSec: 3, inRest: true }, new Set())).toBe(3);
  });
  it('0 desactiva el conteo', () => {
    expect(countdownToSpeak('work', 0, 1, { fromSec: 0, inRest: true }, new Set())).toBeNull();
  });
  it('puede apagarse en descansos', () => {
    const off = { fromSec: 5, inRest: false };
    expect(countdownToSpeak('rest', 0, 3, off, new Set())).toBeNull();
    expect(countdownToSpeak('roundRest', 0, 3, off, new Set())).toBeNull();
    expect(countdownToSpeak('prepare', 0, 3, off, new Set())).toBe(3);
  });
});
