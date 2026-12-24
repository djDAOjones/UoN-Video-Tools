import type { Edition } from './edition-build'

declare global {
  /** Vite sets this at build time so it can strip staff words from the student edition (VH-129). */
  const __EDITION__: Edition
}
