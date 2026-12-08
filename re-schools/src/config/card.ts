/**
 * The title card's geometry and colours (UVT-12), measured from the project's
 * example video, "Nonreligion 6 v3.mp4", at 1920 × 1080. Every length is a
 * fraction of the frame: an x or a width of the frame's width, a y, a height
 * or a type size of its height, so the card is the same at any 16:9 size.
 */

/** The example frame the measurements were read from. */
const REFERENCE = { widthPx: 1920, heightPx: 1080 } as const

/** A horizontal pixel measurement of the example, as a fraction of the frame's width. */
const x = (px: number): number => px / REFERENCE.widthPx
/** A vertical pixel measurement of the example, as a fraction of the frame's height. */
const y = (px: number): number => px / REFERENCE.heightPx

/** The title card: two panels, an illustration, the project's logo, a title, a rule and a subtitle. */
export const CARD = {
  /** Where the pale panel on the left meets the white panel on the right. */
  panelSplitX: x(685),
  /** The left panel's pale blue. */
  panelColour: '#d3e9f4',
  /** The right panel's white. */
  groundColour: '#ffffff',
  /** The rule between the title and the subtitle. */
  ruleColour: '#5db4e1',
  /** The title's and subtitle's ink. */
  inkColour: '#000000',
  /** The illustration: fitted whole inside this box, centred in the left panel. */
  illustration: { centreX: x(342.5), centreY: y(552), maxWidth: x(540), maxHeight: y(660) },
  /** The project's logo: fitted whole inside this box, against its left and top edges. */
  logo: { left: x(745), top: y(22), maxWidth: x(520), maxHeight: y(393) },
  /** The column the title and subtitle are set in. */
  text: { left: x(758), right: x(1866) },
  /** The rule, at its resting place under a one-line title and over a two-line subtitle. */
  rule: { left: x(740), right: x(1866), centreY: y(790), thickness: y(6) },
  /** The title: light, on up to two lines, its last baseline a fixed step above the rule. */
  title: { size: y(86), weight: 300, baselineAboveRule: y(42), linePitch: y(100), maxLines: 2 },
  /**
   * The subtitle: regular, its first baseline a fixed step below the rule.
   * Past `linesBeforePush` lines the whole block moves up a line at a time,
   * so the last line keeps its place and the type never shrinks.
   */
  subtitle: { size: y(76), weight: 400, baselineBelowRule: y(103), linePitch: y(95), maxLines: 4, linesBeforePush: 2 },
  /** The most lines the title and subtitle may take together before the title would meet the logo. */
  maxLinesTotal: 5,
  /** The family both faces are registered under: Source Sans 3 (OFL), standing in for Myriad Pro. */
  fontFamily: 'Source Sans 3',
} as const

/** The ending's cards: the partners' card on white, then the University's on Nottingham Blue. */
export const ENDING = {
  /** The partners' card's ground. */
  partnerGroundColour: '#ffffff',
  /** The project's logo at the top of the partners' card: fitted inside this box, centred. */
  projectLogo: { centreX: 0.5, centreY: 0.3, maxWidth: 0.4, maxHeight: 0.36 },
  /** The rule under the project's logo. */
  rule: { left: 0.2, right: 0.8, centreY: 0.56, thickness: y(6) },
  /** The partners' row: its centre line with the project's logo above it, and alone. */
  rowCentreY: { withProjectLogo: 0.77, alone: 0.5 },
  /** Each partner's logo is scaled to this share of the frame's area, so wide and tall marks weigh alike. */
  logoArea: { withProjectLogo: 0.026, alone: 0.04 },
  /** A partner's logo is never taller or wider than this, whatever its shape. */
  logoMaxHeight: { withProjectLogo: 0.2, alone: 0.26 },
  logoMaxWidth: 0.27,
  /** The space between two partners' logos. */
  logoGap: 0.06,
  /** Nottingham Blue, `--uon-brand-blue` in `shared/brand/tokens.brand.css`. */
  uonGroundColour: '#10263b',
  /** The University's white logo: its width, centred. */
  uonLogo: { centreX: 0.5, centreY: 0.5, width: 0.3 },
} as const

/** The page's previews: what stands in for the recording under a card before one is chosen. */
export const PREVIEW = {
  /** The preview canvas's own size in pixels; the page scales it to fit. */
  widthPx: 1280,
  heightPx: 720,
  /** The colour standing in for the recording. */
  standInColour: '#405162',
} as const
