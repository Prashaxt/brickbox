// @vitest-environment jsdom
//
// The engine's pointer, option and lifecycle logic, run under jsdom with a fake layout
// (see helpers/fake-layout.ts). These checks run in CI on every pull request.
// They do not prove how anything LOOKS. demo/test-0.4.0.html does that, in real browsers.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { brickbox } from '../src/index';
import { CARD, leave, mount, ptr, pv, tiltOf, triggerResize, installFakeLayout, type Mounted } from './helpers/fake-layout';

installFakeLayout();

const live: Mounted[] = [];
const box = (...a: Parameters<typeof mount>) => { const m = mount(...a); live.push(m); return m; };
afterEach(() => { live.splice(0).forEach((m) => m.remove()); vi.useRealTimers(); vi.restoreAllMocks(); });

const near = (t: { x: number; y: number } | null, x: number, y: number, e = 0.05) => {
  expect(t).not.toBeNull();
  expect(Math.abs(t!.x - x)).toBeLessThan(e);
  expect(Math.abs(t!.y - y)).toBeLessThan(e);
};
const REST = { x: 14, y: 22 };
const W = 200, H = 120; // the size of CARD

describe('structure', () => {
  it('keeps the child as the same node inside the 3D layers', () => {
    const m = box();
    expect(m.child.isConnected).toBe(true);
    expect(m.wrap.querySelector('[data-bb=sink]')!.contains(m.child)).toBe(true);
    for (const part of ['persp', 'obj', 'sink', 'walls']) expect(m.wrap.querySelector(`[data-bb=${part}]`)).not.toBeNull();
  });

  it('builds walls and hides them from assistive tech, and they ignore the pointer', () => {
    const m = box();
    const walls = m.wrap.querySelector<HTMLElement>('[data-bb=walls]')!;
    expect(walls.querySelectorAll('i').length).toBeGreaterThan(3);
    expect(walls.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(walls).pointerEvents).toBe('none');
    expect(getComputedStyle(walls.querySelector('i')!).pointerEvents).toBe('none');
  });

  it('keeps text selectable in hover mode', () => {
    const m = box({ control: 'hover' });
    expect(getComputedStyle(m.child).userSelect).not.toBe('none');
  });
});

describe('hover', () => {
  it('starts at the resting tilt and follows the pointer by the documented maths', () => {
    const m = box({ control: 'hover' });
    near(tiltOf(m.wrap), REST.x, REST.y);
    ptr(m.child, 'pointermove', W * 0.5, H * 0.5); near(tiltOf(m.wrap), 4.2, 6.6);
    ptr(m.child, 'pointermove', W * 0.95, H * 0.5); near(tiltOf(m.wrap), 4.2, 6.6 - 0.9 * 42);
    ptr(m.child, 'pointermove', W * 0.05, H * 0.5); near(tiltOf(m.wrap), 4.2, 6.6 + 0.9 * 42);
    ptr(m.child, 'pointermove', W * 0.5, H * 0.95); near(tiltOf(m.wrap), 4.2 - 0.9 * 42, 6.6);
    ptr(m.child, 'pointermove', W * 0.5, H * 0.05); near(tiltOf(m.wrap), 4.2 + 0.9 * 42, 6.6);
  });

  it('returns to the resting tilt when the pointer leaves', () => {
    const m = box({ control: 'hover' });
    ptr(m.child, 'pointermove', W * 0.9, H * 0.5); leave(m.wrap);
    near(tiltOf(m.wrap), REST.x, REST.y);
  });

  it('flips direction with reverseHover', () => {
    const a = box({ control: 'hover' }), b = box({ control: 'hover', reverseHover: true });
    ptr(a.child, 'pointermove', W * 0.95, H * 0.9); ptr(b.child, 'pointermove', W * 0.95, H * 0.9);
    expect(tiltOf(a.wrap)!.y).toBeLessThan(REST.y);
    expect(tiltOf(b.wrap)!.y).toBeGreaterThan(REST.y);
    expect(tiltOf(a.wrap)!.x).toBeLessThan(REST.x);
    expect(tiltOf(b.wrap)!.x).toBeGreaterThan(REST.x);
  });

  it('keeps the tilt after leaving when springBack is false', () => {
    const m = box({ control: 'hover', springBack: false });
    ptr(m.child, 'pointermove', W * 0.95, H * 0.5); const during = tiltOf(m.wrap); leave(m.wrap);
    expect(tiltOf(m.wrap)).toEqual(during);
    expect(during!.y).not.toBeCloseTo(REST.y);
  });

  it('uses a custom resting tilt', () => {
    const m = box({ control: 'hover', tilt: { x: -5, y: 9 } });
    near(tiltOf(m.wrap), -5, 9);
    ptr(m.child, 'pointermove', W * 0.5, H * 0.5); leave(m.wrap);
    near(tiltOf(m.wrap), -5, 9);
  });

  it('does not count the cut-off corner of a rounded shape as inside', () => {
    const m = box({ control: 'hover' });
    ptr(m.child, 'pointermove', 1, 1); near(tiltOf(m.wrap), REST.x, REST.y);       // the sharp corner is outside a 20px radius
    ptr(m.child, 'pointermove', 100, 60); expect(tiltOf(m.wrap)!.x).toBeCloseTo(4.2, 1); // the middle is inside
  });

  it('ignores plain hover when control is static or drag', () => {
    for (const control of ['static', 'drag'] as const) {
      const m = box({ control }); ptr(m.child, 'pointermove', W * 0.9, H * 0.5);
      near(tiltOf(m.wrap), REST.x, REST.y);
    }
  });
});

describe('drag and press', () => {
  const drag = (m: Mounted, dx: number, dy: number, type: 'mouse' | 'touch' = 'mouse', endAt?: [number, number]) => {
    const x = W / 2, y = H / 2;
    ptr(m.child, 'pointerdown', x, y, type); ptr(window, 'pointermove', x + dx, y + dy, type);
    const during = tiltOf(m.wrap); ptr(window, 'pointerup', ...(endAt ?? [x + dx, y + dy]), type);
    return during;
  };

  it('tilts by the drag distance times sensitivity, and springs back on release', () => {
    const m = box({ control: 'drag' });
    near(drag(m, 60, 40), 14 - 40 * 0.5, 22 - 60 * 0.5);
    near(tiltOf(m.wrap), REST.x, REST.y);
  });

  it('treats a move under 5px as a click, not a drag', () => {
    const m = box({ control: 'drag' });
    near(drag(m, 3, 2), REST.x, REST.y);
  });

  it('flips with reverseDrag and scales with sensitivity', () => {
    near(drag(box({ control: 'drag', reverseDrag: true }), 20, 10), 14 + 5, 22 + 10);
    near(drag(box({ control: 'drag', advanced: { sensitivity: 1 } }), 20, 10), 14 - 10, 22 - 20);
  });

  it('never goes past maxAngle', () => {
    near(drag(box({ control: 'drag' }), 3000, -3000), 60, -60);
    near(drag(box({ control: 'drag', maxAngle: 30 }), -3000, 3000), -30, 30);
  });

  it('leaves the box where it was dropped when springBack is false', () => {
    const m = box({ control: 'drag', springBack: false });
    drag(m, 40, 0); near(tiltOf(m.wrap), 14, 22 - 20);
  });

  it('in both mode, resumes hover if released over the box, and rests if released far away', () => {
    const m = box({ control: 'both' });
    drag(m, 50, 0, 'mouse', [W / 2, H / 2]); near(tiltOf(m.wrap), 4.2, 6.6);
    drag(m, 50, 0, 'mouse', [W + 900, H + 900]); near(tiltOf(m.wrap), REST.x, REST.y);
  });

  it('sinks on press, comes back up when a drag starts and on release', () => {
    const m = box({ control: 'drag', pressSink: 50 }); const x = W / 2, y = H / 2;
    ptr(m.child, 'pointerdown', x, y); expect(pv(m.wrap)).toBe('0.5');
    ptr(window, 'pointermove', x + 30, y); expect(pv(m.wrap)).toBe('1');
    ptr(window, 'pointerup', x + 30, y); expect(pv(m.wrap)).toBe('1');
    ptr(m.child, 'pointerdown', x, y); expect(pv(m.wrap)).toBe('0.5');
    ptr(window, 'pointerup', x, y); expect(pv(m.wrap)).toBe('1');
  });

  it('lets a click through after a press, and swallows the click that ends a drag', () => {
    const m = box({ control: 'drag' }); let clicks = 0;
    const btn = m.child.querySelector('button')!; btn.addEventListener('click', () => clicks++);
    const x = W / 2, y = H / 2;
    ptr(btn, 'pointerdown', x, y); ptr(window, 'pointerup', x, y); btn.click(); expect(clicks).toBe(1);
    ptr(btn, 'pointerdown', x, y); ptr(window, 'pointermove', x + 60, y); ptr(window, 'pointerup', x + 60, y); btn.click(); expect(clicks).toBe(1);
    btn.click(); expect(clicks).toBe(2); // only the one click is swallowed
  });
});

describe('touch', () => {
  it('does nothing on touch hover, tilts on a horizontal drag, and leaves vertical swipes to scrolling', () => {
    const a = box({ control: 'hover' }), b = box({ control: 'hover', touchScroll: false });
    const x = W / 2, y = H / 2;
    ptr(a.child, 'pointermove', x, y, 'touch'); near(tiltOf(a.wrap), REST.x, REST.y);
    ptr(a.child, 'pointerdown', x, y, 'touch'); ptr(window, 'pointermove', x + 60, y + 40, 'touch'); near(tiltOf(a.wrap), 14, 22 - 30); ptr(window, 'pointerup', x + 60, y + 40, 'touch');
    ptr(b.child, 'pointerdown', x, y, 'touch'); ptr(window, 'pointermove', x + 60, y + 40, 'touch'); near(tiltOf(b.wrap), 14 - 20, 22 - 30); ptr(window, 'pointerup', x + 60, y + 40, 'touch');
  });
});

describe('ignore and disabled', () => {
  const KNOBS = '<div class="card" style="width:220px;height:140px;border-top-left-radius:20px;border-top-right-radius:20px;border-bottom-right-radius:20px;border-bottom-left-radius:20px">body'
    + '<div class="knob" style="left:170px;top:10px;width:40px;height:40px"></div>'
    + '<div data-brickbox-ignore class="knob2" style="left:10px;top:10px;width:40px;height:40px"></div></div>';

  it.each(['.knob', '.knob2'])('holds the box still and blocks press and drag over %s', (sel) => {
    const m = box({ control: 'both', pressSink: 50, ignore: '.knob' }, KNOBS);
    ptr(m.child, 'pointermove', 110, 110); const held = tiltOf(m.wrap)!;
    const k = m.child.querySelector<HTMLElement>(sel)!, r = k.getBoundingClientRect(), x = r.left + 20, y = r.top + 20;
    ptr(k, 'pointermove', x, y); expect(tiltOf(m.wrap)).toEqual(held);
    ptr(k, 'pointerdown', x, y); expect(pv(m.wrap)).not.toBe('0.5');
    ptr(window, 'pointermove', x + 60, y + 30); expect(tiltOf(m.wrap)).toEqual(held); ptr(window, 'pointerup', x + 60, y + 30);
  });

  it('still presses when the pointer is on the body', () => {
    const m = box({ control: 'both', pressSink: 50, ignore: '.knob' }, KNOBS);
    ptr(m.child, 'pointerdown', 110, 110); expect(pv(m.wrap)).toBe('0.5');
  });

  it('does nothing while disabled, and works after update({ disabled: false })', () => {
    const m = box({ control: 'both', pressSink: 50, disabled: true });
    ptr(m.child, 'pointermove', W * 0.95, H * 0.5);
    const idle = tiltOf(m.wrap); expect(idle === null || (Math.abs(idle.x - 14) < 0.01 && Math.abs(idle.y - 22) < 0.01)).toBe(true);
    ptr(m.child, 'pointerdown', W * 0.95, H * 0.5); expect(['', '1']).toContain(pv(m.wrap)); ptr(window, 'pointerup', W * 0.95, H * 0.5);
    m.box.update({ disabled: false }); ptr(m.child, 'pointermove', W * 0.95, H * 0.5);
    expect(tiltOf(m.wrap)!.y).toBeLessThan(REST.y);
  });
});

describe('update and resize', () => {
  it('applies new options, and a key set to undefined goes back to its default', () => {
    const m = box({ control: 'hover', tilt: { x: 3, y: 4 } });
    near(tiltOf(m.wrap), 3, 4);
    m.box.update({ tilt: { x: 30, y: 40 } }); near(tiltOf(m.wrap), 30, 40);
    m.box.update({ tilt: undefined }); near(tiltOf(m.wrap), REST.x, REST.y);
  });

  it('rebuilds the walls when the element is resized', () => {
    const m = box();
    const longest = () => Math.max(...[...m.wrap.querySelectorAll<HTMLElement>('[data-bb=walls] i')].map((i) => parseFloat(i.style.width)));
    const before = longest(); m.child.style.width = '300px'; triggerResize();
    expect(longest()).toBeGreaterThan(before + 60);
  });
});

describe('house rules', () => {
  it('destroy() gives back exactly the original HTML', () => {
    for (const html of [CARD, '<button style="padding:8px 16px;width:90px;height:34px">Buy</button>']) {
      const wrap = document.createElement('div'); wrap.innerHTML = html; document.body.appendChild(wrap);
      const before = wrap.outerHTML; const b = brickbox(wrap);
      b.destroy(); expect(wrap.outerHTML).toBe(before); wrap.remove();
    }
  });

  it('destroy() removes every event listener it added', () => {
    const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
    const live: Array<{ t: unknown; type: string; fn: unknown; cap: boolean }> = [];
    const cap = (o: unknown) => (typeof o === 'boolean' ? o : !!(o && (o as AddEventListenerOptions).capture));
    const idx = (t: unknown, type: string, fn: unknown, c: boolean) => live.findIndex((r) => r.t === t && r.type === type && r.fn === fn && r.cap === c);
    vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(function (this: EventTarget, type, fn, o) {
      if (idx(this, type, fn, cap(o)) < 0) live.push({ t: this, type, fn, cap: cap(o) });
      return add.call(this, type, fn as EventListener, o);
    });
    vi.spyOn(EventTarget.prototype, 'removeEventListener').mockImplementation(function (this: EventTarget, type, fn, o) {
      const i = idx(this, type, fn, cap(o)); if (i >= 0) live.splice(i, 1);
      return rem.call(this, type, fn as EventListener, o);
    });
    const m = mount({ control: 'both', pressSink: 50, shadow: 'bottom' });
    ptr(m.child, 'pointermove', 100, 60); ptr(m.child, 'pointerdown', 100, 60); ptr(window, 'pointermove', 140, 60); ptr(window, 'pointerup', 140, 60);
    m.box.update({ depth: 40 }); m.box.destroy(); m.wrap.remove();
    expect(live.map((r) => r.type)).toEqual([]);
  });

  it('starts no timers while idle', () => {
    vi.useFakeTimers();
    const m = box({ control: 'both', shadow: 'followLight' });
    ptr(m.child, 'pointermove', 100, 60); leave(m.wrap);
    vi.runOnlyPendingTimers(); // let anything started by setup settle
    expect(vi.getTimerCount()).toBe(0);
  });

  it('makes no network or storage calls', () => {
    const calls: string[] = [];
    const spy = (obj: any, name: string, label: string) => { if (obj && typeof obj[name] === 'function') vi.spyOn(obj, name).mockImplementation((() => { calls.push(label); }) as never); };
    spy(globalThis, 'fetch', 'fetch'); spy(XMLHttpRequest.prototype, 'open', 'XHR'); spy(navigator, 'sendBeacon', 'beacon');
    for (const n of ['setItem', 'getItem', 'removeItem']) spy(Storage.prototype, n, 'storage.' + n);
    const m = box({ control: 'both', shadow: 'followLight', pressSink: 40 });
    ptr(m.child, 'pointermove', 100, 60); ptr(m.child, 'pointerdown', 100, 60); ptr(window, 'pointermove', 140, 60); ptr(window, 'pointerup', 140, 60);
    m.box.update({ depth: 50, sideColor: 'red' }); m.remove();
    expect(calls).toEqual([]);
  });
});


describe('per-side colours', () => {
  const SHARP = '<div style="width:200px;height:120px">box</div>'; // four walls, in the order left, bottom, right, top
  const strips = (m: Mounted) => [...m.wrap.querySelectorAll<HTMLElement>('[data-bb=walls] i')];

  it('paints each wall with the colour of the side it faces', () => {
    const m = box({ sideTopColor: 'red', sideRightColor: 'green', sideBottomColor: 'blue', sideLeftColor: 'yellow', shading: false }, SHARP);
    const [left, bottom, right, top] = strips(m).map((s) => s.style.background);
    expect(left).toContain('yellow'); expect(bottom).toContain('blue'); expect(right).toContain('green'); expect(top).toContain('red');
  });

  it('uses sideColor for sides that have no colour of their own', () => {
    const m = box({ sideColor: 'purple', sideTopColor: 'red', shading: false }, SHARP);
    const [left, bottom, right, top] = strips(m).map((s) => s.style.background);
    expect(top).toContain('red');
    for (const s of [left, bottom, right]) expect(s).toContain('purple');
  });

  it('hides the walls of a side set to none or transparent, and only those', () => {
    const m = box({ sideColor: 'red', sideLeftColor: 'none', sideTopColor: 'transparent' }, SHARP);
    expect(strips(m).map((s) => s.style.visibility)).toEqual(['hidden', '', '', 'hidden']);
  });

  it('builds no walls at all when every side is none or transparent', () => {
    const m = box({ sideColor: 'none' }, SHARP);
    expect(strips(m).length).toBe(0);
    const n = box({ sideTopColor: 'none', sideRightColor: 'none', sideBottomColor: 'transparent', sideLeftColor: 'none' }, SHARP);
    expect(strips(n).length).toBe(0);
  });

  it('shows a hidden side again after update()', () => {
    const m = box({ sideColor: 'red', sideLeftColor: 'none' }, SHARP);
    m.box.update({ sideLeftColor: undefined });
    expect(strips(m).map((s) => s.style.visibility)).toEqual(['', '', '', '']);
  });

  it('keeps matching the face on the sides set to match', () => {
    const m = box({ sideColor: 'red', sideBottomColor: 'match', shading: false }, '<div style="width:200px;height:120px;background-color:rgb(10, 20, 30)">box</div>');
    const [left, bottom] = strips(m).map((s) => s.style.background);
    expect(bottom).toContain('rgb(10, 20, 30)');
    expect(left).toContain('red');
  });
});

describe('per-side colours follow the face', () => {
  const style = document.createElement('style');
  style.textContent = '.tk-red { background-color: rgb(255, 0, 0); } .tk-blue { background-color: rgb(0, 0, 255); }';
  const FACE = '<div class="tk-blue" style="width:200px;height:120px">box</div>'; // four walls: left, bottom, right, top
  const walls = (m: Mounted) => [...m.wrap.querySelectorAll<HTMLElement>('[data-bb=walls] i')].map((i) => i.style.background);
  const settle = () => new Promise((r) => setTimeout(r, 120));
  document.head.appendChild(style);

  it('repaints a match side when the face colour changes, and leaves the other sides alone', async () => {
    const m = box({ sideColor: 'green', sideBottomColor: 'match', shading: false }, FACE);
    expect(walls(m)[1]).toContain('rgb(0, 0, 255)');
    m.child.className = 'tk-red'; await settle();
    const [left, bottom, right, top] = walls(m);
    expect(bottom).toContain('rgb(255, 0, 0)');
    for (const s of [left, right, top]) expect(s).toContain('green');
  });

  it('still repaints when every side is match', async () => {
    const m = box({ sideColor: 'match', shading: false }, FACE);
    m.child.className = 'tk-red'; await settle();
    for (const s of walls(m)) expect(s).toContain('rgb(255, 0, 0)');
  });

  it('does not repaint sides set to a fixed colour', async () => {
    const m = box({ sideColor: 'green', shading: false }, FACE);
    m.child.className = 'tk-red'; await settle();
    for (const s of walls(m)) expect(s).toContain('green');
  });
});
