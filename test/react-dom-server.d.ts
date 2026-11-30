// Types for the one react-dom function the server-rendering test uses.
// This avoids adding @types/react-dom as a dependency just for a test.
declare module 'react-dom/server' {
  export function renderToString(element: unknown): string;
}
