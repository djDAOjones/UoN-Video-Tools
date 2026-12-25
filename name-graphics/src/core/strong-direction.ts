/**
 * Which characters give a row its direction (VNG-23): those of Unicode's
 * strong bidirectional classes, L, R and AL (UAX #9, table 4), as rule P2
 * looks for them. JavaScript's regular expressions cannot ask for a
 * character's Bidi_Class, and its being a letter does not say: a Roman
 * numeral, a circled letter and most scripts' digits are strong and no
 * letters, and some modifier letters are not strong.
 */

/** The kinds of character that are never strong: marks set on another, spaces, controls, joining and quoting punctuation, and places kept for no character. */
const NEVER_STRONG = /[\p{Mn}\p{Me}\p{Z}\p{Cc}\p{Pc}\p{Pi}\p{Pf}\p{Noncharacter_Code_Point}]/u

/**
 * Every other character that is not strong, by Unicode 17's Bidi_Class: the
 * digits, signs, symbols and controls of classes EN, ES, ET, AN, CS, BN, ON
 * and the explicit marks. Made from the character database as ICU holds it,
 * with the private use areas as the database has them, L. What is in neither
 * list is strong, as Unicode has a place with no character yet; a symbol
 * newer than Unicode 17 reads so until this is made again.
 */
const NOT_STRONG = new RegExp(
  [
    '[',
    String.raw`\u0021-\u0040\u005b-\u0060\u007b-\u00a9\u00ac-\u00b4\u00b6-\u00b9\u00bc-\u00bf\u00d7\u00f7\u02b9\u02ba`,
    String.raw`\u02c2-\u02cf\u02d2-\u02df\u02e5-\u02ed\u02ef-\u02ff\u0374\u0375\u037e\u0384\u0385\u0387\u03f6\u058a`,
    String.raw`\u058d-\u058f\u0600-\u0607\u0609\u060a\u060c\u060e\u060f\u0660-\u066c\u06dd\u06de\u06e9\u06f0-\u06f9`,
    String.raw`\u07f6-\u07f9\u0890\u0891\u08e2\u09f2\u09f3\u09fb\u0af1\u0bf3-\u0bfa\u0c78-\u0c7e\u0e3f\u0f3a-\u0f3d`,
    String.raw`\u1390-\u1399\u1400\u169b\u169c\u17db\u17f0-\u17f9\u1800-\u180e\u1940\u1944\u1945\u19de-\u19ff\u1fbd`,
    String.raw`\u1fbf-\u1fc1\u1fcd-\u1fcf\u1fdd-\u1fdf\u1fed-\u1fef\u1ffd\u1ffe\u200b-\u200d\u2010-\u2070\u2074-\u207e`,
    String.raw`\u2080-\u208e\u20a0-\u20cf\u2100\u2101\u2103-\u2106\u2108\u2109\u2114\u2116-\u2118\u211e-\u2123\u2125\u2127`,
    String.raw`\u2129\u212e\u213a\u213b\u2140-\u2144\u214a-\u214d\u2150-\u215f\u2189-\u218b\u2190-\u2335\u237b-\u2394`,
    String.raw`\u2396-\u2429\u2440-\u244a\u2460-\u249b\u24ea-\u26ab\u26ad-\u27ff\u2900-\u2b73\u2b76-\u2bff\u2ce5-\u2cea`,
    String.raw`\u2cf9-\u2cff\u2e00-\u2e5d\u2e80-\u2e99\u2e9b-\u2ef3\u2f00-\u2fd5\u2ff0-\u3004\u3008-\u3020\u3030`,
    String.raw`\u3036\u3037\u303d-\u303f\u309b\u309c\u30a0\u30fb\u31c0-\u31e5\u31ef\u321d\u321e\u3250-\u325f\u327c-\u327e`,
    String.raw`\u32b1-\u32bf\u32cc-\u32cf\u3377-\u337a\u33de\u33df\u33ff\u4dc0-\u4dff\ua490-\ua4c6\ua60d-\ua60f`,
    String.raw`\ua673-\ua67f\ua700-\ua721\ua788\ua828-\ua82b\ua838\ua839\ua874-\ua877\uab6a\uab6b\ufb29\ufbc3-\ufbd2`,
    String.raw`\ufd3e-\ufd4f\ufd90\ufd91\ufdc8-\ufdcf\ufdfd-\ufe19\ufe30-\ufe52\ufe54-\ufe66\ufe68-\ufe6b\ufeff`,
    String.raw`\uff01-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffe6\uffe8-\uffee\ufff0-\ufffd\u{10101}\u{10140}-\u{1018c}`,
    String.raw`\u{10190}-\u{1019c}\u{101a0}\u{102e1}-\u{102fb}\u{1091f}\u{10b39}-\u{10b3f}\u{10d30}-\u{10d39}`,
    String.raw`\u{10d40}-\u{10d49}\u{10d6e}\u{10e60}-\u{10e7e}\u{10ed0}-\u{10ed8}\u{11052}-\u{11065}\u{11660}-\u{1166c}`,
    String.raw`\u{11fd5}-\u{11ff1}\u{16fe2}\u{1bca0}-\u{1bca3}\u{1cc00}-\u{1ccd5}\u{1ccf0}-\u{1ccfc}\u{1cd00}-\u{1ceb3}`,
    String.raw`\u{1ceba}-\u{1ced0}\u{1cee0}-\u{1cef0}\u{1d173}-\u{1d17a}\u{1d1e9}\u{1d1ea}\u{1d200}-\u{1d245}`,
    String.raw`\u{1d300}-\u{1d356}\u{1d6c1}\u{1d6db}\u{1d6fb}\u{1d715}\u{1d735}\u{1d74f}\u{1d76f}\u{1d789}\u{1d7a9}`,
    String.raw`\u{1d7c3}\u{1d7ce}-\u{1d7ff}\u{1e2ff}\u{1eef0}\u{1eef1}\u{1f000}-\u{1f02b}\u{1f030}-\u{1f093}`,
    String.raw`\u{1f0a0}-\u{1f0ae}\u{1f0b1}-\u{1f0bf}\u{1f0c1}-\u{1f0cf}\u{1f0d1}-\u{1f0f5}\u{1f100}-\u{1f10f}\u{1f12f}`,
    String.raw`\u{1f16a}-\u{1f16f}\u{1f1ad}\u{1f260}-\u{1f265}\u{1f300}-\u{1f6d8}\u{1f6dc}-\u{1f6ec}\u{1f6f0}-\u{1f6fc}`,
    String.raw`\u{1f700}-\u{1f7d9}\u{1f7e0}-\u{1f7eb}\u{1f7f0}\u{1f800}-\u{1f80b}\u{1f810}-\u{1f847}\u{1f850}-\u{1f859}`,
    String.raw`\u{1f860}-\u{1f887}\u{1f890}-\u{1f8ad}\u{1f8b0}-\u{1f8bb}\u{1f8c0}\u{1f8c1}\u{1f8d0}-\u{1f8d8}`,
    String.raw`\u{1f900}-\u{1fa57}\u{1fa60}-\u{1fa6d}\u{1fa70}-\u{1fa7c}\u{1fa80}-\u{1fa8a}\u{1fa8e}-\u{1fac6}\u{1fac8}`,
    String.raw`\u{1facd}-\u{1fadc}\u{1fadf}-\u{1faea}\u{1faef}-\u{1faf8}\u{1fb00}-\u{1fb92}\u{1fb94}-\u{1fbfa}`,
    String.raw`\u{e0000}-\u{e0fff}`,
    ']',
  ].join(''),
  'u',
)

/**
 * Whether a character is strong: one that sets the direction of a row it is
 * first in.
 *
 * @param character - One character.
 * @returns True for Unicode's classes L, R and AL.
 */
export function isStrong(character: string): boolean {
  return !NEVER_STRONG.test(character) && !NOT_STRONG.test(character)
}
