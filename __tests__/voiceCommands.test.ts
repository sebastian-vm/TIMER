import { CommandDebouncer, detectCommand } from '@/domain/voiceCommands';

describe('detectCommand', () => {
  it.each([
    ['Dale play', 'play'],
    ['dale PLAY!', 'play'],
    ['Detente', 'pause'],
    ['detenté por favor', 'pause'],
    ['Stop', 'stop'],
    ['STOP.', 'stop'],
    ['pausa', 'pause'],
  ])('"%s" -> %s', (txt, cmd) => {
    expect(detectCommand(txt)).toBe(cmd);
  });

  it('ignora frases sin comando', () => {
    expect(detectCommand('cinco cuatro tres')).toBeNull();
    expect(detectCommand('')).toBeNull();
    expect(detectCommand('terminado')).toBeNull();
  });

  it('gana el último comando dicho', () => {
    expect(detectCommand('detente no mejor dale play')).toBe('play');
    expect(detectCommand('dale play stop')).toBe('stop');
  });
});

describe('CommandDebouncer', () => {
  it('no repite el mismo comando dentro de la ventana', () => {
    const d = new CommandDebouncer(1500);
    expect(d.accept('pause', 0)).toBe(true);
    expect(d.accept('pause', 800)).toBe(false);
    expect(d.accept('play', 900)).toBe(true);
    expect(d.accept('play', 3000)).toBe(true);
  });
});
