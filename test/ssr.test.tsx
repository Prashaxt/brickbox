import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { BrickBox } from '../src/react';

// These tests run in plain Node, so `window` and `document` do not exist.
// They check house rule 5: nothing touches the browser while rendering or importing on a server.

afterEach(() => vi.restoreAllMocks());

describe('server environment', () => {
  it('really has no browser globals (guards the tests below)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    expect(typeof HTMLElement).toBe('undefined');
  });
});

describe('importing on a server', () => {
  it('brickbox (core) imports', async () => {
    const m = await import('../src/index');
    expect(typeof m.brickbox).toBe('function');
  });

  it('brickbox/react imports', async () => {
    const m = await import('../src/react');
    expect(m.BrickBox).toBeDefined();
  });

  it('brickbox/element imports, and defineBrickBox does nothing without a browser', async () => {
    const m = await import('../src/element');
    expect(typeof m.BrickBoxElement).toBe('function');
    expect(() => m.defineBrickBox()).not.toThrow();
  });

  it('importing adds no browser globals', async () => {
    await import('../src/index');
    await import('../src/react');
    await import('../src/element');
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });
});

describe('rendering <BrickBox> on a server', () => {
  it('renders the child inside the 3D structure', () => {
    const html = renderToString(
      <BrickBox>
        <button>Press me</button>
      </BrickBox>,
    );
    expect(html).toContain('<button>Press me</button>');
    for (const part of ['persp', 'obj', 'sink', 'walls']) expect(html).toContain(`data-bb="${part}"`);
  });

  it('leaves the walls empty and hidden from assistive tech (they are built in the browser)', () => {
    const html = renderToString(<BrickBox><div>x</div></BrickBox>);
    const walls = html.match(/<div data-bb="walls"[^>]*>(.*?)<\/div>/);
    expect(walls).not.toBeNull();
    expect(walls![0]).toContain('aria-hidden="true"');
    expect(walls![1]).toBe('');
    expect(html).not.toContain('<i');
  });

  it('keeps the child exactly once', () => {
    const html = renderToString(<BrickBox><p>only once</p></BrickBox>);
    expect(html.split('only once').length - 1).toBe(1);
  });

  it('accepts every option without touching the browser', () => {
    expect(() =>
      renderToString(
        <BrickBox
          depth={30} control="drag" tilt={{ x: 10, y: 20 }} maxAngle={45} springBack={false} springDuration={500}
          pressSink={50} pressDuration={100} sideColor="#09f" shading light="top-right" perspective={800}
          edgeColor="auto" edgeWidth={2} touchScroll={false} disabled={false} reverseHover reverseDrag
          ignore=".skip" shadow="followLight 10px 2px rgba(0,0,0,.3)" lift={20}
          advanced={{ tolerance: 0.5, sensitivity: 1, bounce: 0.5, cull: false, trackColor: false }}
        >
          <div>child</div>
        </BrickBox>,
      ),
    ).not.toThrow();
  });

  it('renders every layer without the options leaking into the HTML as attributes', () => {
    const html = renderToString(
      <BrickBox depth={30} pressSink={50} sideColor="red" shadow="bottom"><div>x</div></BrickBox>,
    );
    for (const name of ['depth=', 'pressSink', 'sideColor', 'shadow=']) expect(html).not.toContain(name);
  });

  it('puts className, id and other HTML attributes on the wrapper', () => {
    const html = renderToString(
      <BrickBox className="card" id="hero" data-x="1"><div>x</div></BrickBox>,
    );
    expect(html).toMatch(/^<div[^>]*class="card"/);
    expect(html).toMatch(/^<div[^>]*id="hero"/);
    expect(html).toMatch(/^<div[^>]*data-x="1"/);
  });

  it('uses the element given in `as`', () => {
    const html = renderToString(<BrickBox as="section"><div>x</div></BrickBox>);
    expect(html.startsWith('<section')).toBe(true);
    expect(html.endsWith('</section>')).toBe(true);
  });

  it('produces no React warnings (for example about layout effects on the server)', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderToString(<BrickBox><div>x</div></BrickBox>);
    expect(err).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('gives the same HTML twice for the same props (stable for hydration)', () => {
    const make = () => renderToString(<BrickBox depth={20} sideColor="red"><div>x</div></BrickBox>);
    expect(make()).toBe(make());
  });
});
