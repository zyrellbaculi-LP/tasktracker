/** Vite's `?raw` import: the file's text, bundled into the main process. */
declare module '*.svg?raw' {
  const text: string
  export default text
}
