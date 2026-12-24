/**
 * What the picture is mostly made of. Slides and screen recordings are
 * high-contrast static detail that compresses extremely efficiently; a talking
 * head does not. The Finisher's spec section 6.2 sets different bitrates for
 * each.
 *
 * `unknown` is the honest state before anything has looked at the pixels, and
 * resolves to the higher bitrate — guessing "slides" on camera footage would
 * visibly damage it, while the reverse only costs file size.
 */
export type ContentClass = 'screen' | 'camera' | 'unknown'
