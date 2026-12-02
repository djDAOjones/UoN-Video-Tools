/**
 * Where a problem report goes, and how much of it fits in one email link
 * (VH-93), and the footer's other routes (VH-182).
 *
 * A report leaves through the user's own email app, never through a request
 * the app makes: "no media egress" and acceptance criterion 9 stay exactly as
 * they were. These are the numbers that shape that email.
 */

import { EDITION, type Edition } from './edition'
import { EDITION_ADDRESSES, EDITION_NAMES } from './edition-build'
import { STAFF_WORDS } from './staff-words'

/**
 * The learning content team's address, where problem reports go (VH-182, the
 * owner's answer of 2026-10-24). A role address, so it survives a change of
 * maintainer; the accessibility statement's contact follows it.
 */
export const FEEDBACK_ADDRESS = 'UI-Learning-Content@nottingham.ac.uk'

/** The learning content team's own Creators team on Teams; staff's help link, opened in a new tab (VH-148). */
export const CREATORS_TEAM_URL = STAFF_WORDS
  ? 'https://teams.microsoft.com/l/team/19%3A14c7a4d2bf43456fa0c3c52c851fb097%40thread.tacv2/conversations?groupId=bd942b5f-5389-410c-abf2-9ba087360738&tenantId=67bda7ee-fd80-41ef-ac91-358418290a1e'
  : ''

/**
 * University Self Service, students' help link, opened in a new tab: students
 * cannot open the Creators team (VH-182, the owner's answer of 2026-10-24).
 */
export const SELF_SERVICE_URL = 'https://selfservice.nottingham.ac.uk'

/**
 * Each edition's one help link (VH-129, answer 8), by its element's id in
 * the footer: staff the Creators team, students Self Service. The other
 * edition's link is taken out of the page at build (`edition-html.ts`).
 */
export const HELP_LINKS: Readonly<Record<Edition, { readonly id: string; readonly href: string }>> = {
  staff: { id: 'contact-creators', href: CREATORS_TEAM_URL },
  student: { id: 'contact-self-service', href: SELF_SERVICE_URL },
}

/**
 * The staff footer's link to the student edition's one copy (VH-129,
 * criterion 11, "Link to it"), so staff can send students to it.
 */
export const STUDENT_EDITION_URL = EDITION_ADDRESSES.student

/**
 * Each edition's own feedback form (VH-129, the owner's words of 2026-12-01),
 * replacing the one shared form of VH-160: what people think of the tool,
 * beside Report a problem, which stays the route for a problem. A plain
 * address, opened in a new tab: nothing from the page is ever added to it
 * (the rules' no-egress line).
 */
export const FEEDBACK_FORM_URLS: Readonly<Record<Edition, string>> = {
  staff: STAFF_WORDS ? 'https://forms.cloud.microsoft/e/uET11ijMNh' : '',
  student: 'https://forms.cloud.microsoft/e/hxykLg0f8X',
}

/** This edition's feedback form. */
export function feedbackFormUrl(edition: Edition = EDITION): string {
  return FEEDBACK_FORM_URLS[edition]
}

/**
 * The email's subject: the edition's name, so the one shared address can
 * tell the two apart (VH-129, answer 9). The build identity is appended, so a
 * report names the code it is about.
 */
export function feedbackSubject(edition: Edition = EDITION): string {
  return `${EDITION_NAMES[edition]} problem report`
}

/**
 * Where better wording for a machine-translated page goes (VH-105): the
 * owner's own address, chosen on 2026-10-18 with the decision to put the
 * Chinese and Malay pages live. The note on a translated page links to it.
 */
export const TRANSLATION_FEEDBACK_ADDRESS = 'joe.bell@nottingham.ac.uk'

/**
 * That email's subject, before the language's own name: the edition's name
 * (VH-129, a writer's choice) and the language, and nothing about the video,
 * the file or the device (the rules' no-egress line). No body is prefilled.
 */
export function translationFeedbackSubject(edition: Edition = EDITION): string {
  return `${EDITION_NAMES[edition]} translation`
}

/**
 * The longest `mailto:` link built, in characters. Some mail clients cut a
 * link's body at about 2,000; the details are trimmed from the end to fit, and
 * the user's own words never are.
 */
export const FEEDBACK_MAILTO_MAX_CHARACTERS = 1800

/** How many of the most recent log lines go with a report. Enough for context, short enough to read. */
export const FEEDBACK_RECENT_LOG_LINES = 8

/** The longest single log line kept, in characters; the rest is cut with an ellipsis. */
export const FEEDBACK_LOG_LINE_MAX_CHARACTERS = 140

/**
 * How long the leave warning stays lifted after the email app is asked to
 * open, in milliseconds. Chrome treats a followed `mailto:` link as leaving
 * the page, so with a job running it would ask "Leave site?" over it, although
 * the page stays. The warning is put back after this.
 */
export const FEEDBACK_LEAVE_WARNING_PAUSE_MS = 1000

/**
 * How long opening the dialog waits for the worker's log lines, in
 * milliseconds. A hung job is what most needs reporting, and a hung worker
 * may never answer; the dialog then goes on with the main thread's lines.
 */
export const FEEDBACK_WORKER_LOG_WAIT_MS = 1000
