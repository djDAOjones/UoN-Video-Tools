// The lobbies' tools and addresses (UVT-11): which tools each lobby lists, in
// its order, and where each opens from each home. On the preview, GitHub
// Pages, the tools are folders beside the lobby. On Xerte, the public home,
// each tool and each lobby is a project of its own, a page on
// xerte.nottingham.ac.uk; the addresses are the owner's records of 2026-12-04
// (UVT-11's Notes). A tool with no address at a home shows there unlinked,
// "Coming soon": Name Graphics' Xerte page, play_57301, waits for its first
// release (VNG-9).

/** The two lobbies. The student lobby names nothing of the staff side (rules, Always). */
export type Edition = 'staff' | 'student'

/** Where a lobby is served: the unadvertised preview on GitHub Pages, or Xerte, the public home. */
export type Home = 'preview' | 'xerte'

/** The homes each lobby is built for: the staff lobby on both, the student lobby on Xerte only (the brief's Direction). */
export const EDITION_HOMES: Readonly<Record<Edition, readonly Home[]>> = {
  staff: ['preview', 'xerte'],
  student: ['xerte'],
}

/** The tools a lobby can list. */
export type ToolId = 'finisherStaff' | 'finisherStudent' | 'routePlotter' | 'nameGraphics'

/** A tool as the lobbies list it. */
export interface Tool {
  /** Who it is for, marked on the staff lobby: staff only, or everyone. */
  readonly audience: 'staff' | 'everyone'
  /** Its address at each home, or null where it has not shipped there: shown unlinked, "Coming soon". */
  readonly href: Readonly<Record<Home, string | null>>
}

const XERTE = 'https://xerte.nottingham.ac.uk/'

/** Every tool, with its audience and its address at each home. */
export const TOOLS: Readonly<Record<ToolId, Tool>> = {
  finisherStaff: {
    audience: 'staff',
    href: { preview: 'finisher/', xerte: `${XERTE}play_56624` },
  },
  finisherStudent: {
    audience: 'everyone',
    href: { preview: 'finisher-student/', xerte: `${XERTE}play_57300` },
  },
  routePlotter: {
    audience: 'everyone',
    href: { preview: `${XERTE}play_56450`, xerte: `${XERTE}play_56450` },
  },
  nameGraphics: {
    audience: 'everyone',
    href: { preview: 'name-graphics/', xerte: null },
  },
}

/** The tools each lobby lists, in its order: the student lobby lists only the tools for everyone. */
export const EDITION_TOOLS: Readonly<Record<Edition, readonly ToolId[]>> = {
  staff: ['finisherStaff', 'finisherStudent', 'routePlotter', 'nameGraphics'],
  student: ['finisherStudent', 'routePlotter', 'nameGraphics'],
}

/** Each lobby's own Xerte page. The staff lobby gives staff the student lobby's, to send on. */
export const LOBBY_ADDRESSES: Readonly<Record<Edition, string>> = {
  staff: `${XERTE}play_57302`,
  student: `${XERTE}play_57303`,
}

/**
 * Each lobby's help link, opened in a new tab: the Finisher's for the same
 * readers (its `src/config/feedback.ts`), the Creators team on Teams for staff
 * and Self Service for students.
 */
export const HELP_LINKS: Readonly<Record<Edition, string>> = {
  staff:
    'https://teams.microsoft.com/l/team/19%3A14c7a4d2bf43456fa0c3c52c851fb097%40thread.tacv2/conversations?groupId=bd942b5f-5389-410c-abf2-9ba087360738&tenantId=67bda7ee-fd80-41ef-ac91-358418290a1e',
  student: 'https://selfservice.nottingham.ac.uk',
}

/**
 * Where better wording for a machine-translated lobby goes: the Finisher's
 * address, on the owner's word of 2026-12-04, "Same as Finisher". The root's
 * `scripts/build-lobby.test.mjs` holds it equal to the Finisher's
 * `TRANSLATION_FEEDBACK_ADDRESS`.
 */
export const TRANSLATION_FEEDBACK_ADDRESS = 'joe.bell@nottingham.ac.uk'
