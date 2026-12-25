/** What the remembered choices ask of a browser's store: `localStorage` gives both. */

export interface ReadableStore {
  getItem(key: string): string | null
}

export interface WritableStore {
  setItem(key: string, value: string): void
}
