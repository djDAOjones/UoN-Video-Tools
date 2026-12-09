/**
 * The choices kept between visits (UVT-12), in this browser alone: the
 * card's text and picture, the music and the ending's logos, so the next
 * video in a series starts from the last one's, and whether progress is
 * announced (UVT-13). Nothing is uploaded.
 */
import { DEFAULT_ILLUSTRATION_ID, ILLUSTRATIONS, PARTNERS, type PartnerId } from '../config/assets'

/** What the user chooses, apart from the recording and its trim. */
export interface Settings {
  readonly hasTitleCard: boolean
  readonly title: string
  readonly subtitle: string
  /** The illustration's identifier, or null for none. */
  readonly illustrationId: string | null
  readonly openingMusic: boolean
  readonly projectLogoOnEnding: boolean
  readonly partnerIds: readonly PartnerId[]
  readonly hasUonCard: boolean
  readonly closingMusic: boolean
  /** Whether a screen reader is told how far the video has got as it is made; the outcome is said either way (UVT-13, WCAG 2.2.4). */
  readonly announceProgress: boolean
}

/** The choices a first visit starts from: everything on, the example video's picture. */
export const DEFAULT_SETTINGS: Settings = {
  hasTitleCard: true,
  title: '',
  subtitle: '',
  illustrationId: DEFAULT_ILLUSTRATION_ID,
  openingMusic: true,
  projectLogoOnEnding: true,
  partnerIds: PARTNERS.map((partner) => partner.id),
  hasUonCard: true,
  closingMusic: true,
  announceProgress: true,
}

/** The key the choices are kept under; the number changes with their shape. */
const STORAGE_KEY = 're-schools-video-tool.settings.1'

/** Whether a value is an object with named members. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The saved choices, each member checked and a missing or malformed one left at its default. */
export function loadSettings(): Settings {
  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return DEFAULT_SETTINGS
  }
  if (!isRecord(saved)) return DEFAULT_SETTINGS
  const flag = (name: keyof Settings): boolean => {
    const value = saved[name]
    const fallback = DEFAULT_SETTINGS[name]
    return typeof value === 'boolean' ? value : fallback === true
  }
  const text = (name: 'title' | 'subtitle'): string => {
    const value = saved[name]
    return typeof value === 'string' ? value : DEFAULT_SETTINGS[name]
  }
  const illustrationId = saved['illustrationId']
  const partnerIds = saved['partnerIds']
  return {
    hasTitleCard: flag('hasTitleCard'),
    title: text('title'),
    subtitle: text('subtitle'),
    illustrationId:
      illustrationId === null
        ? null
        : ILLUSTRATIONS.some((illustration) => illustration.id === illustrationId) && typeof illustrationId === 'string'
          ? illustrationId
          : DEFAULT_SETTINGS.illustrationId,
    openingMusic: flag('openingMusic'),
    projectLogoOnEnding: flag('projectLogoOnEnding'),
    partnerIds: Array.isArray(partnerIds)
      ? PARTNERS.filter((partner) => partnerIds.includes(partner.id)).map((partner) => partner.id)
      : DEFAULT_SETTINGS.partnerIds,
    hasUonCard: flag('hasUonCard'),
    closingMusic: flag('closingMusic'),
    announceProgress: flag('announceProgress'),
  }
}

/** Keep the choices; a browser that refuses storage loses nothing but the convenience. */
export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Private browsing or a full store: the page works without it.
  }
}
