import { describe, it, expect, vi, afterEach } from 'vitest';
import { resolve } from '../src/core';
import type { Advanced, BrickBoxOptions, Tilt } from '../src/types';

afterEach(() => vi.restoreAllMocks());

describe('resolve: defaults', () => {
  it('fills in every default when no options are given', () => {
    expect(resolve({})).toEqual({
      depth: 24, control: 'hover', tx: 14, ty: 22, max: 60,
      springBack: true, springDur: 700, pressSink: undefined, pressDur: 150, shadow: undefined, lift: undefined,
      side: 'match', sides: { top: 'match', right: 'match', bottom: 'match', left: 'match' }, followsFace: true, shading: true, light: 315, persp: 1000, edge: 'none', edgeW: 1,
      touchScroll: true, disabled: false, reverseHover: false, reverseDrag: false, ignore: undefined,
      tol: 0.25, sens: 0.5, bounce: 1, cull: true, track: true,
    });
  });

  it('treats explicit undefined like "not given"', () => {
    const all = Object.fromEntries(
      ['depth', 'control', 'tilt', 'maxAngle', 'springBack', 'springDuration', 'pressSink', 'pressDuration', 'sideColor', 'sideTopColor', 'sideRightColor', 'sideBottomColor', 'sideLeftColor', 'shading', 'light', 'perspective', 'edgeColor', 'edgeWidth', 'touchScroll', 'disabled', 'reverseHover', 'reverseDrag', 'ignore', 'shadow', 'lift', 'advanced']
        .map((k) => [k, undefined]),
    ) as BrickBoxOptions;
    expect(resolve(all)).toEqual(resolve({}));
  });
});

describe('resolve: every option is read', () => {
  // `Required<>` makes this a compile error when an option is added to BrickBoxOptions
  // without being added here, so a new option cannot be forgotten by resolve().
  const advanced: Required<Advanced> = { tolerance: 0.5, sensitivity: 1.5, bounce: 0.25, cull: false, trackColor: false };
  const all: Required<Omit<BrickBoxOptions, 'advanced'>> & { advanced: Required<Advanced> } = {
    depth: '2rem', control: 'drag', tilt: { x: 5, y: -8 }, maxAngle: 45, springBack: false, springDuration: 300,
    pressSink: '60%', pressDuration: 90, sideColor: '#336699', sideTopColor: '#111', sideRightColor: '#222', sideBottomColor: '#333', sideLeftColor: '#444', shading: true, light: 'bottom-right', perspective: 800,
    edgeColor: 'auto', edgeWidth: 3, reverseHover: true, reverseDrag: true, ignore: '.knob', touchScroll: false,
    disabled: true, shadow: 'followLight 12px 2px red', lift: 10, advanced,
  };

  it('maps each option to its resolved field', () => {
    expect(resolve(all)).toEqual({
      depth: '2rem', control: 'drag', tx: 5, ty: -8, max: 45,
      springBack: false, springDur: 300, pressSink: '60%', pressDur: 90, shadow: 'followLight 12px 2px red', lift: 10,
      side: '#336699', sides: { top: '#111', right: '#222', bottom: '#333', left: '#444' }, followsFace: false, shading: true, light: 135, persp: 800, edge: 'auto', edgeW: 3,
      touchScroll: false, disabled: true, reverseHover: true, reverseDrag: true, ignore: '.knob',
      tol: 0.5, sens: 1.5, bounce: 0.25, cull: false, track: false,
    });
  });

  it('does not change the object it was given', () => {
    const frozen = Object.freeze({ ...all, tilt: Object.freeze({ ...all.tilt }), advanced: Object.freeze({ ...advanced }) });
    expect(() => resolve(frozen)).not.toThrow();
  });
});

describe('resolve: zero and false are real values, not "missing"', () => {
  it('keeps 0 and false instead of falling back to the default', () => {
    const r = resolve({
      depth: 0, maxAngle: 0, springDuration: 0, pressDuration: 0, light: 0, perspective: 0, edgeWidth: 0,
      tilt: { x: 0, y: 0 }, springBack: false, touchScroll: false, advanced: { bounce: 0, cull: false, trackColor: false, sensitivity: 0 },
    });
    expect(r).toMatchObject({
      depth: 0, max: 0, springDur: 0, pressDur: 0, light: 0, persp: 0, edgeW: 0, tx: 0, ty: 0,
      springBack: false, touchScroll: false, bounce: 0, cull: false, track: false, sens: 0,
    });
  });

  it('fills only the missing half of a partial tilt', () => {
    expect(resolve({ tilt: { x: 5 } as unknown as Tilt })).toMatchObject({ tx: 5, ty: 22 });
    expect(resolve({ tilt: { y: 7 } as unknown as Tilt })).toMatchObject({ tx: 14, ty: 7 });
  });

  it('fills only the missing keys of a partial advanced object', () => {
    expect(resolve({ advanced: { tolerance: 1 } })).toMatchObject({ tol: 1, sens: 0.5, bounce: 1, cull: true, track: true });
  });
});

describe('resolve: light', () => {
  const words = { top: 0, 'top-right': 45, right: 90, 'bottom-right': 135, bottom: 180, 'bottom-left': 225, left: 270, 'top-left': 315 } as const;

  it.each(Object.entries(words))('the word "%s" is %i degrees', (word, deg) => {
    expect(resolve({ light: word as keyof typeof words }).light).toBe(deg);
  });

  it('passes degrees through unchanged, including values outside 0 to 360', () => {
    for (const deg of [30, 359.5, 720, -90]) expect(resolve({ light: deg }).light).toBe(deg);
  });

  it('falls back to top-left for a word it does not know', () => {
    expect(resolve({ light: 'upwards' as never }).light).toBe(315);
  });
});

describe('resolve: sideColor and shading', () => {
  it('follows the face (match) with shading on by default', () => {
    expect(resolve({})).toMatchObject({ side: 'match', shading: true });
    expect(resolve({ sideColor: 'match' })).toMatchObject({ side: 'match', shading: true });
  });

  it('turns shading off by default for an explicit colour', () => {
    expect(resolve({ sideColor: 'red' })).toMatchObject({ side: 'red', shading: false });
    expect(resolve({ sideColor: 'rgb(10, 20, 30)' })).toMatchObject({ shading: false });
  });

  it('lets an explicit shading value win in both directions', () => {
    expect(resolve({ sideColor: 'red', shading: true }).shading).toBe(true);
    expect(resolve({ sideColor: 'match', shading: false }).shading).toBe(false);
  });

  it('trims spaces around sideColor', () => {
    expect(resolve({ sideColor: '  red  ' }).side).toBe('red');
    expect(resolve({ sideColor: ' match ' })).toMatchObject({ side: 'match', shading: true });
  });

  it('keeps "none" and "transparent" as they are, with no default shading', () => {
    expect(resolve({ sideColor: 'none' })).toMatchObject({ side: 'none', shading: false });
    expect(resolve({ sideColor: 'transparent' })).toMatchObject({ side: 'transparent', shading: false });
  });
});

describe('resolve: per-side colours', () => {
  it('every side falls back to sideColor', () => {
    expect(resolve({ sideColor: 'red' }).sides).toEqual({ top: 'red', right: 'red', bottom: 'red', left: 'red' });
    expect(resolve({}).sides).toEqual({ top: 'match', right: 'match', bottom: 'match', left: 'match' });
  });

  it('a side-specific value overrides sideColor for that side only, and is trimmed', () => {
    const r = resolve({ sideColor: 'red', sideTopColor: ' blue ', sideLeftColor: 'none' });
    expect(r.sides).toEqual({ top: 'blue', right: 'red', bottom: 'red', left: 'none' });
    expect(r.side).toBe('red');
  });

  it('shading still depends only on sideColor, and an explicit shading wins', () => {
    expect(resolve({ sideTopColor: 'red' }).shading).toBe(true);
    expect(resolve({ sideColor: 'red', sideTopColor: 'match' }).shading).toBe(false);
    expect(resolve({ sideTopColor: 'red', shading: false }).shading).toBe(false);
  });

  it('followsFace is true while any side is match', () => {
    expect(resolve({ sideColor: 'red' }).followsFace).toBe(false);
    expect(resolve({ sideColor: 'red', sideBottomColor: 'match' }).followsFace).toBe(true);
    expect(resolve({ sideTopColor: 'red', sideRightColor: 'red', sideBottomColor: 'red' }).followsFace).toBe(true);
  });
});

describe('resolve: other rules', () => {
  it('treats an empty ignore selector as unset', () => {
    expect(resolve({ ignore: '' }).ignore).toBeUndefined();
    expect(resolve({ ignore: '.knob, [data-x]' }).ignore).toBe('.knob, [data-x]');
  });

  it('passes pressSink, shadow and lift through unchanged (they are interpreted later)', () => {
    expect(resolve({ pressSink: 150 }).pressSink).toBe(150);
    expect(resolve({ shadow: 'bottom' }).shadow).toBe('bottom');
    expect(resolve({ lift: -30 }).lift).toBe(-30);
    expect(resolve({ lift: '1rem' }).lift).toBe('1rem');
  });

  it('warns once, and only once, about the removed pressDepth option, and ignores it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = resolve({ pressDepth: 4 } as unknown as BrickBoxOptions);
    resolve({ pressDepth: 4 } as unknown as BrickBoxOptions);
    expect(first.pressSink).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('[brickbox]');
    expect(String(warn.mock.calls[0][0])).toContain('pressSink');
  });

  it('stays silent when pressDepth is not used', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    resolve({ depth: 10, pressSink: 50 });
    expect(warn).not.toHaveBeenCalled();
  });

  it('runs without a browser (no window or document needed)', () => {
    expect(typeof window).toBe('undefined');
    expect(() => resolve({ depth: 10 })).not.toThrow();
  });
});
