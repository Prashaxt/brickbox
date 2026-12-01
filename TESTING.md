# Testing brickbox

brickbox is checked in layers. Automated checks run in CI on every pull request. What only a real browser can show is checked by hand, and the results are recorded below.

## What runs where

| Layer | What it checks | Where it runs | Command |
| --- | --- | --- | --- |
| Typecheck | Types across `src/` and `test/` | CI and your machine | `npm run typecheck` |
| Unit tests | Pure logic: geometry, parsing, `resolve()` defaults | CI and your machine | `npm test` |
| Server rendering | `<BrickBox>` renders, and every entry point imports, in plain Node with no `window` | CI and your machine | `npm test` |
| jsdom tests | Pointer, option and lifecycle logic against a fake layout | CI and your machine | `npm test` |
| Size budget | Gzipped size of every built file | CI and your machine | `npm run build && npm run size` |
| Package checks | The built package loads as ESM and CJS in Node, and only the intended files are published | CI and your machine | `npm run build && node scripts/check-package.mjs` |
| `publint` and `are-the-types-wrong` | `exports` map and types resolve correctly | CI | see `.github/workflows/ci.yml` |
| **Test page** | The real engine in a real browser: 3D, shapes, shadows, nesting, colour tracking, interaction | **By hand, in a browser** | open `demo/test-0.4.0.html` |

A green CI means the logic, the package and the size are fine. It cannot tell you how brickbox looks or behaves in a browser, because nothing in CI runs one. That is what the test page and the table below are for.

## Running the test page

1. Build, then serve the repository (browsers block module imports from `file://`):

   ```
   npm run build
   npx serve .
   ```

2. Open `/demo/test-0.4.0.html` in the browser you want to test.
3. Wait for the summary line at the top. It should read "N of N checks passed. Everything works." Any row marked FAIL says what it expected and what it got.
4. Try the interactive sections below the automatic checks (press, shadow, dragging, colour tracking, `calc()` shapes, nesting). Look for flicker, gaps between walls, and wrong colours. Automatic checks cannot see those.
5. Click **Copy the result line**. It copies one line with the date, your browser, and the number of checks passed, for example:

   ```
   2026-11-30 | Mozilla/5.0 (...) Chrome/158.0.0.0 Safari/537.36 | 74/74 passed
   ```

6. Add a row to the table below with a pull request, or send the line in a browser test report issue.

A failure in only one browser is a real browser difference, so please report it even if everything else passes.

## Browser results

Results are for the brickbox version in the first column. Please test the latest release, and say if you tested a branch.

| brickbox | Browser | Version | OS / device | Date | Result | Tested by |
| --- | --- | --- | --- | --- | --- | --- |
| 1.0.0 | Chrome | 158 | Windows 10/11 | 2026-11-30 | 74/74 passed | maintainer |
| | Firefox (desktop) | | | | | |
| | Safari (macOS) | | | | | |
| | Safari (iPhone or iPad) | | | | | |
| | Chrome (Android) | | | | | |
| | Edge (desktop) | | | | | |

A blank row means that browser has been tried by someone but its result line is not recorded yet, or has not been tried at all. Please add yours.

## What is not covered

- **`prefers-reduced-motion`.** The test page cannot switch it. Turn it on in your system settings and check that tilting stays still.
- **Real touch scrolling.** The page uses synthetic pointer events, which are not the same as a finger. On a phone, check that a vertical swipe on a box scrolls the page and a horizontal drag tilts it.
- **Visual quality.** Shading, seams between walls and curved shapes are judged by eye. Pull requests that change them should include a before and after screenshot.
- **Performance.** Nothing measures frame rate. The size budget is the only automated limit.
- **Browsers not in the table.** Older browsers and unusual setups are untested until someone reports them.

## When to run what

| You changed | Run |
| --- | --- |
| Pure logic, types, docs | `npm run typecheck` and `npm test` |
| An option, or pointer or lifecycle behaviour | the above, and add a test in `test/dom.test.ts` |
| `src/core.ts`, `src/structure.ts`, or anything visual | everything above, plus the test page in at least one real browser (Safari or Firefox as well, if you can) |
| The built package, `exports` or `package.json` | the above, plus `npm run build && node scripts/check-package.mjs` |
| A release | all of the above, the test page in every browser in the table, and a new row for the new version |
