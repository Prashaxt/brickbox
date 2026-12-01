// A tiny stand-in for browser layout, so the engine can run under jsdom.
//
// jsdom has no layout: every size is 0 and there is no ResizeObserver. This file gives the
// elements used in the tests the size written in their inline style (width, height, left, top),
// puts every box at the page origin, and lets a test trigger a "resize" by hand.
//
// What this proves: the pointer, option and lifecycle LOGIC. What it can not prove: anything that
// needs a real browser (3D rendering, shading, seams). demo/test-0.4.0.html covers that.
import { vi } from 'vitest';
import { brickbox } from '../../src/index';
import type { BrickBoxInstance, BrickBoxOptions } from '../../src/types';

const num = (v: string) => parseFloat(v) || 0;
const sizeOf = (el: HTMLElement): { w: number; h: number } => {
  const w = num(el.style.width), h = num(el.style.height);
  if (w || h) return { w, h };
  const c = el.firstElementChild as HTMLElement | null;
  return c ? sizeOf(c) : { w: 0, h: 0 };
};

const observers: Array<() => void> = [];
class FakeResizeObserver {
  constructor(private cb: () => void) { observers.push(cb); }
  observe() {}
  unobserve() {}
  disconnect() { const i = observers.indexOf(this.cb); if (i >= 0) observers.splice(i, 1); }
}

let installed = false;
export function installFakeLayout() {
  if (installed) return;
  installed = true;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = FakeResizeObserver;
  const def = (name: string, get: (this: HTMLElement) => number) => Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get });
  def('offsetWidth', function () { return sizeOf(this).w; });
  def('offsetHeight', function () { return sizeOf(this).h; });
  def('offsetLeft', function () { return 0; });
  def('offsetTop', function () { return 0; });
  Element.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const { w, h } = sizeOf(this), left = num(this.style.left), top = num(this.style.top);
    return { left, top, right: left + w, bottom: top + h, width: w, height: h, x: left, y: top, toJSON() {} } as DOMRect;
  };
}

/** Tell every live box its element was resized (the fake ResizeObserver never fires by itself). */
export const triggerResize = () => [...observers].forEach((cb) => cb());

// jsdom does not expand the `border-radius` shorthand in computed styles, so the four corners are written out.
export const CARD = '<div class="card" style="width:200px;height:120px;border-top-left-radius:20px;border-top-right-radius:20px;border-bottom-right-radius:20px;border-bottom-left-radius:20px"><span>card</span> <button class="inner">go</button></div>';

export interface Mounted { wrap: HTMLElement; child: HTMLElement; box: BrickBoxInstance; remove(): void }

/** Put `html` inside a fresh wrapper in the document and wrap it with brickbox. */
export function mount(opts: BrickBoxOptions = {}, html = CARD): Mounted {
  installFakeLayout();
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  document.body.appendChild(wrap);
  const child = wrap.firstElementChild as HTMLElement;
  const box = brickbox(wrap, { depth: 30, ...opts });
  return { wrap, child, box, remove() { try { box.destroy(); } catch { /* already destroyed */ } wrap.remove(); } };
}

/** Dispatch a pointer event at a point given as a fraction of the box (0 to 1), or at exact pixels. */
export function ptr(target: EventTarget, type: string, x: number, y: number, pointerType: 'mouse' | 'touch' = 'mouse') {
  return target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType,
    pointerId: pointerType === 'touch' ? 2 : 1, button: 0, buttons: type === 'pointerup' ? 0 : 1,
  }));
}
export const leave = (el: Element) => el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', pointerId: 1 }));

/** The tilt brickbox last set, in degrees. */
export function tiltOf(wrap: HTMLElement): { x: number; y: number } | null {
  const el = wrap.querySelector<HTMLElement>('[data-bb=obj]');
  const m = el && (el.style.transform || '').match(/rotateX\((-?[\d.e-]+)deg\) rotateY\((-?[\d.e-]+)deg\)/);
  return m ? { x: +m[1], y: -m[2] } : null;
}
/** The value of the --bb-p press variable on the sink layer. */
export const pv = (wrap: HTMLElement) => wrap.querySelector<HTMLElement>('[data-bb=sink]')?.style.getPropertyValue('--bb-p') ?? '';

export const fakeTimers = () => vi.useFakeTimers();
