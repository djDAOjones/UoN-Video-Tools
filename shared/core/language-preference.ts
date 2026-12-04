/**
 * Where a person's chosen page language is remembered, in this browser only.
 * Nothing about it leaves the device. It is one key for every page of the UoN
 * Video Tools, so a choice made in a lobby carries into a tool on the same
 * site (UVT-11). The value is the Finisher's `LANGUAGE_PREFERENCE_KEY`, in its
 * `src/config/languages.ts` at bba90167; the root's
 * `scripts/shared-brand.test.mjs` holds the two equal until the Finisher takes
 * it from here.
 */
export const LANGUAGE_PREFERENCE_KEY = 'uon-video-helper:language'
