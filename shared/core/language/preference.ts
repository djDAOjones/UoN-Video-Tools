/**
 * Where the chosen language is remembered (VH-105): this browser, this
 * origin, and nowhere else — a guarded read and write, because a private
 * window or a full store refuses, and the page works without it. Pure, so the
 * storage failing is tested in Node.
 *
 * The Finisher's two routines from `src/i18n/preference.ts` at `f334d3f7`
 * (UVT-15), each body unchanged; only their types differ: any tool's language
 * tags, and the key a required argument. The shared preference key is
 * `LANGUAGE_PREFERENCE_KEY` in `../language-preference.ts`; a tool passes it
 * where its build may carry an organisation's name, and a key of its own where
 * it may not, since a default here would carry it into every build.
 */

/**
 * The remembered language, or `null` when nothing valid is remembered or
 * the store cannot be read. Only a tag in `offered` counts: a language
 * remembered while it was on, and since turned off, falls back rather than
 * showing a page nobody has signed off.
 *
 * @param storage - The store to read, such as `localStorage`, or `null` where there is none.
 * @param offered - The languages the page offers now.
 * @param key - Where the choice is kept in the store.
 */
export function readLanguagePreference<Tag extends string>(
  storage: Pick<Storage, 'getItem'> | null,
  offered: readonly Tag[],
  key: string,
): Tag | null {
  try {
    const stored = storage?.getItem(key)
    return offered.find((tag) => tag === stored) ?? null
  } catch {
    return null
  }
}

/**
 * Remembers the language; a storage that refuses is ignored and the session keeps the choice in memory.
 *
 * @param storage - The store to write, such as `localStorage`, or `null` where there is none.
 * @param tag - The language chosen.
 * @param key - Where the choice is kept in the store.
 */
export function writeLanguagePreference<Tag extends string>(
  storage: Pick<Storage, 'setItem'> | null,
  tag: Tag,
  key: string,
): void {
  try {
    storage?.setItem(key, tag)
  } catch {
    // Private windows and full stores refuse; the choice lives on in this tab.
  }
}
