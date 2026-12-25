// V31-A11Y stage 3: the standard pack's Playwright configuration. Headless Chromium, WORKERS at once, no retry; every
// output — the JSON report, attachments and test output — goes to the run folder the command made outside the
// checkout, and snapshots are never updated, so the gate writes nothing in the checkout. Run it through
// `npm run a11y` (tools/a11y-run.mjs), which sets A11Y_RUN_DIR and the project's server. Stage 4's extended command
// adds projects through A11Y_PROJECTS: firefox and webkit re-run the specs for the engines method, and touch runs the
// adaptation and journey specs under Playwright's Pixel 7 descriptor on Chromium; the report maps each project to its
// method through run.json. Keyboard tests go through the helpers' engine-aware Tab: Option+Tab in WebKit on macOS, and
// Firefox launched with every control in its tab order, whatever the Mac's own keyboard setting says. `npm run
// a11y:sample` (tools/a11y-sample.mjs) sets A11Y_SAMPLE, which selects sample.spec.ts alone; no other run selects it.
import { defineConfig, devices } from '@playwright/test';
import { join } from 'node:path';

const run = process.env.A11Y_RUN_DIR;
if (!run) throw new Error('A11Y_RUN_DIR is unset: run the accessibility gate through `npm run a11y`, which keeps its output outside the checkout');
const server = process.env.A11Y_SERVER ? JSON.parse(process.env.A11Y_SERVER) : null;
// The project's server runs from the project's root, as the project runs it; Playwright would otherwise use this folder.
const root = process.env.A11Y_ROOT || process.cwd();
// On a Mac, Chromium leaves its lowest-priority work undone. That work draws the parts of a page not needed yet, and in
// the two stops caught (UVT-24) such a thread was drawing a letter while the page's other drawing waited, most likely for
// the lock it held and the time a busy Mac did not give it. A part that comes to be needed is drawn at normal priority.
const CHROMIUM = { args: process.platform === 'darwin' ? ['--disable-best-effort-tasks'] : [] };
const declared: { name: string; stands: string }[] = process.env.A11Y_PROJECTS ? JSON.parse(process.env.A11Y_PROJECTS) : [{ name: 'chromium', stands: 'standard' }];
const projects = declared.map((p) => (p.name === 'touch'
  ? { name: 'touch', testMatch: ['adaptation.spec.ts', 'journeys.spec.ts'], use: { ...devices['Pixel 7'], browserName: 'chromium' as const, launchOptions: CHROMIUM } }
  : p.name === 'firefox'
    ? { name: 'firefox', use: { browserName: 'firefox' as const, launchOptions: { firefoxUserPrefs: { 'accessibility.tabfocus': 7 } } } }
    : { name: p.name, use: { browserName: p.name as 'chromium' | 'webkit', ...(p.name === 'chromium' ? { launchOptions: CHROMIUM } : {}) } }));

// How many tests run at once, the one place it is set (UVT-24, a change of this project's to the pack's file, which
// runs one at a time). Each test opens its own page in its own context, and each worker has its own browser, so focus,
// routes and choices are never shared; what is shared is the server, which only answers GETs from memory, and the test
// recording, made once and never replaced (project.mjs). Four: CI's runner has four cores, and on the owner's Mac of
// ten, which other work shares, four leave room, so no test waits on the machine long enough to meet its time limit.
const WORKERS = 4;

export default defineConfig({
  testDir: '.',
  testMatch: process.env.A11Y_SAMPLE ? ['sample.spec.ts'] : process.env.A11Y_KNOWN_BAD ? ['known-bad/known-bad.spec.ts'] : ['states.spec.ts', 'keyboard.spec.ts', 'adaptation.spec.ts', 'journeys.spec.ts'],
  outputDir: join(run, 'output'),
  // The third, this tool's own, looks at a step open far too long (UVT-24, UVT-58).
  reporter: [['list'], ['json', { outputFile: join(run, 'playwright.json') }], ['./stuck.mjs']],
  updateSnapshots: 'none',
  forbidOnly: true,
  retries: 0,
  workers: WORKERS,
  fullyParallel: true, // the tests of one file too: each file is a loop over the states
  timeout: 60_000,
  use: { baseURL: process.env.A11Y_BASE_URL || undefined, headless: true, viewport: { width: 1280, height: 800 }, trace: 'off', screenshot: 'off', video: 'off' },
  projects,
  webServer: server ? { command: server.command, url: server.url, cwd: root, reuseExistingServer: false, timeout: server.timeout ?? 60_000 } : undefined,
});
