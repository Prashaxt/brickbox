# Contributing to brickbox

Thanks for wanting to help. brickbox gives any element real 3D depth, and we want it to stay small, predictable and kind to the pages it lives on. This guide explains how to propose changes and what we check before merging.

New here? Reports from real browsers and devices are the easiest first contribution, and no code is needed (see "Ways to help").

## House rules

Every change is checked against these six rules.

1. **The element stays real.** The user's element is the front face. We never clone, hide or rewrite their content. Text stays selectable, and links and buttons keep working.
2. **Tiny, with no dependencies.** No runtime dependencies and no stylesheet to import. `npm run size` enforces a size budget.
3. **Quiet at rest.** No timers, animation loops or listeners doing work while nobody is touching the element. Motion comes from CSS transitions. The one exception is a short per-frame re-read while a colour or shape transition runs on the element, which stops when the transition ends.
4. **Gentle with the page.** Wrapping an element must not change its layout. Walls are `aria-hidden` and ignore the pointer. `prefers-reduced-motion` is respected. Nothing touches the network or storage.
5. **Safe on the server.** No `window` or `document` access while rendering.
6. **Honest about limits.** If something does not work, the docs say so. Do not hide a limitation behind a quiet fallback.

## Ways to help

- **Report a bug.** Use the bug report form. Include the browser and version, your OS or device, a minimal example that reproduces it (a playground link is perfect), what you expected, and a screenshot or short recording if you can.
- **Test in more browsers.** Use the browser test report form. Safari, Firefox and older phones are where 3D rendering differs most, especially for nesting, shadows and colour tracking. "Everything worked" is a useful report. Add your result to the table in [TESTING.md](TESTING.md), or use the browser test report form.
- **Improve the docs and examples.** The website at brickbox.js.org is maintained separately. If a docs page is wrong or unclear, open an issue here and name the page.
- **Suggest a feature.** See the next section first.

## Before you write code

- **Bugs and small fixes:** open a pull request directly.
- **New options, changed defaults, new shapes or new behaviour:** open an issue first (use the feature request form). The options are a public contract (names, defaults and units), and changing them later breaks people. Describe the problem, what you propose, and what it costs in size.

Already planned: a mode with no extra wrapper element, and a fix for a press firing before a drag starts.

Out of scope: WebGL or Three.js, 3D models, per-child depth, and built-in animation presets.

## Setup

You need Node 22.18 or newer to work on brickbox. The build tool (tsup 9) asks for it, and the test runner needs 22.12 or newer. The published package itself declares Node 18 or newer for the people who use it.

```
git clone https://github.com/Prashaxt/brickbox.git
cd brickbox
npm install
npm run typecheck
npm test
npm run build
npm run size
node scripts/check-package.mjs
```

To work on the code with the demo open, use two terminals:

```
npm run dev      # rebuilds dist/ whenever you save
npx serve .      # serves the repo, then open /demo/index.html
```

Browsers block module imports from `file://`, so always open the demo through the server.

Layout of the code:

- `src/core.ts`: the engine, `brickbox(el, options)`
- `src/geometry.ts`: outline sampling and gradient maths (pure, unit-tested)
- `src/parse.ts`: small pure helpers for press, shadow and path parsing (unit-tested)
- `src/structure.ts`: the inline styles shared by every entry point
- `src/react.tsx`: the React wrapper
- `src/element.ts`: the `<brick-box>` custom element
- `src/types.ts`: the public options, with doc comments
- `test/`: the Vitest tests (see "How we test" below)
  - `test/*.test.ts`: unit tests for pure logic (geometry, parsing, `resolve()` defaults)
  - `test/ssr.test.tsx`: server rendering and importing in plain Node
  - `test/dom.test.ts`: pointer, option and lifecycle logic under jsdom, with a fake layout (`test/helpers/fake-layout.ts`)
- `demo/`: the demo and a test page with automatic checks
- `scripts/size.mjs`: prints bundle sizes and fails when one is over its budget
- `scripts/check-package.mjs`: loads the built package in Node and checks what would be published

## Adding or changing an option

An option appears in several places, and missing one is the most common mistake. Check each:

1. `src/types.ts`: the type, with a doc comment and `@default`.
2. `src/core.ts`: the default in `resolve()` and the behaviour.
3. `src/react.tsx`: list it in both the props destructuring and the `options` object.
4. `src/element.ts`: add the kebab-case name to `ATTRS` and read it in `read()`.
5. A unit test if the logic is pure (parsing, maths, option handling).
6. A line under "Unreleased" in `CHANGELOG.md`.

Then open an issue or mention the change in your pull request so the website docs can be updated.

## Making a change

1. Fork the repo and branch from `main`, for example `fix/centered-resize`.
2. Keep the pull request focused on one idea.
3. Add or update tests. Pure logic goes in a unit test. Pointer, option and lifecycle behaviour goes in `test/dom.test.ts`. Anything visual is checked by hand in a real browser and shown in the pull request (see below).
4. Run `npm run typecheck`, `npm test`, `npm run build`, `npm run size` and `node scripts/check-package.mjs`. All must pass.
5. Add a line under `## Unreleased` at the top of `CHANGELOG.md` (create the heading if it is missing).
6. Open the pull request using the template.

### How we test

CI runs these on every pull request. A red CI means the pull request is not ready to merge:

- the typecheck and all Vitest tests: unit tests, server rendering, and the jsdom tests
- the build, the size budget, and `scripts/check-package.mjs`
- `publint` and `are-the-types-wrong`, which check the package's `exports` and types

The jsdom tests run the real engine, but against a fake layout, because jsdom has no layout and no 3D. They prove the logic (which way the tilt goes, when a press sinks, what `destroy()` cleans up). They cannot prove how anything looks, and no automated check here does. That is why the test page below is still needed.

### Checking the DOM engine by hand

Build, serve the repo (`npx serve .`) and open `demo/test-0.4.0.html`. It runs automatic checks and has interactive sections for press, shadow, dragging, colour tracking, `calc()` shapes and nesting. Every check should pass in the browsers you try. Use "Copy the result line" to share the outcome, and see [TESTING.md](TESTING.md) for what is tested where and which browsers have been checked. If your change adds behaviour, add a check or a section there, and a test in `test/dom.test.ts` when the logic does not depend on rendering.

A change to `src/core.ts`, `src/structure.ts` or anything visual needs this page to pass in at least one real browser before it is merged. CI cannot do this for you.

### Visual changes

Include a before and after screenshot or a short recording, and say which browsers you tried. Use Chrome plus at least one of Safari or Firefox. For touch or drag changes, test on a real phone.

### Size

`npm run size` prints the gzipped size of every built file and fails when one is over its budget. If your change really needs more, raise the budget in `scripts/size.mjs` in the same pull request and explain why.

### Code style

- TypeScript in strict mode, with small functions and comments that explain why rather than what.
- Public options carry a doc comment with `@default`.
- No new dependencies without discussion.
- `.editorconfig` sets indentation and line endings (2 spaces, LF). Most editors apply it automatically.

### Commit messages

Short and in the imperative, for example "Fix wall alignment after window resize". No prefixes are required.

## Reporting a security issue

Please do not open a public issue. See [SECURITY.md](SECURITY.md).

## Conduct

Please follow the [code of conduct](CODE_OF_CONDUCT.md). Be kind and patient.

## License

By contributing, you agree that your contributions are licensed under the MIT license that covers the project.

## For maintainers: releasing

1. Update `version` in `package.json` and move the "Unreleased" notes into a new section of `CHANGELOG.md`. Follow semantic versioning: renamed or removed options and changed defaults are a major release.
2. Run `npm publish`. It runs the typecheck, tests and build first.
3. Tag the published commit as `vX.Y.Z`, push the tag, and create a GitHub release with the changelog notes.

Published versions cannot be changed or reused, so check `npm publish --dry-run` first.
