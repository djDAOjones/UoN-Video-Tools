/**
 * Telling a phone or tablet from a computer, which only a page can do.
 *
 * In a file of its own so that `capability.ts`, which a worker runs, names
 * nothing a worker lacks.
 *
 * The Finisher's (`finisher/src/media/capability.ts`, UVT-34).
 * The section numbers are its specification's, the VH IDs its record's.
 */

import type { DeviceClass } from '../core/media/capability-report'

/** `navigator.userAgentData` is not in TypeScript's DOM lib yet. */
interface UserAgentDataLike {
  readonly mobile?: boolean
}

/**
 * Whether this is a phone or tablet. **Main thread only.**
 *
 * Spec section 7.3 discourages rather than blocks on mobile, and section 9.4
 * requires the app stay usable there — so a wrong answer costs a needless
 * warning, not a broken app. `userAgentData.mobile` is the honest signal where
 * it exists; the fallback pairs a coarse pointer with a touch screen, which
 * avoids classifying a touchscreen laptop as a phone.
 *
 * The fallback needs `matchMedia`, which a worker does not have — so called
 * from the worker, an iPhone or iPad (no `userAgentData`) read as a desktop
 * and the mobile warning was never shown (VH-113, U-16). The page decides and
 * hands the answer to the worker with the pre-flight request.
 */
export function detectDeviceClass(): DeviceClass {
  const data = (navigator as Navigator & { userAgentData?: UserAgentDataLike }).userAgentData
  if (typeof data?.mobile === 'boolean') return data.mobile ? 'mobile' : 'desktop'

  const coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const touchPoints = navigator.maxTouchPoints ?? 0
  return coarsePointer && touchPoints > 1 ? 'mobile' : 'desktop'
}
