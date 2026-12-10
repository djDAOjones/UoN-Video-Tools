# Architecture — UoN Video Tools

Updated: 2026-12-08

<!-- pm-next architecture record, specification 3.26 — keep this line -->

<!-- pm-next v3.1's optional architecture record (specification 3.26),
     adopted by UVT-8 on the owner's "retrofit everything in full": the
     whole system as the root sees it, the lobby and the two tools.
     Never in the base read: rules.md's By-task row routes to it, "a
     container, external system, boundary or interface change |
     project/architecture.md | 400 | none". A change that adds, removes
     or renames an external system or a container, moves the system's
     boundary or changes how two of them talk updates this file in the
     same change, and its Updated line; so does a person added, removed
     or renamed, which the row does not name. Each tool's own record
     draws its inside: finisher/project/architecture.md and
     name-graphics/project/architecture.md. Directories belong in
     structure.md, not here. The checker reads only the envelope: the
     title, one Updated line, ## System context and ## Containers, each
     with one mermaid fence and its ### Text alternative. -->

## System context

What runs today is drawn in solid lines; what later items bring is
drawn in dashed lines and marked planned. Each tool's own
outside systems, such as the device's files, are in its own record.

```mermaid
flowchart LR
  accTitle: UoN Video Tools, system context
  accDescr: Staff open the lobby and the tools on GitHub Pages' preview, in their own browser, and students can open a tool there; the owner directs the work in GitHub, whose one workflow gates every push to main and publishes the preview; Xerte, the public home, serves the Finisher's two editions from the owner's uploads by hand (0.4.0 when read on 2026-12-04); 0.4.1 there, Name Graphics, the lobbies UVT-11 packages and students starting there are planned.
  staff(["Person: a member of University staff"])
  student(["Person: a student"])
  owner(["Person: the owner"])
  system["System: UoN Video Tools<br>a lobby and three browser-only tools, all static files"]
  github["External system: GitHub<br>the repository and its one workflow"]
  pages["External system: GitHub Pages<br>the unadvertised preview from main"]
  staff -->|"opens the lobby and the tools on the preview"| system
  student -->|"can open a tool on the preview"| system
  owner -->|"directs the work, pushed to main"| github
  github -->|"gates every push to main, then publishes the built site"| pages
  pages -->|"serves the lobby and each tool"| system
  xerte["External system: Xerte<br>the public home"]
  owner -->|"uploads each release by hand, a flat package"| xerte
  xerte -->|"serves the Finisher's two editions, 0.4.0 when read on 2026-12-04, VH-254"| system
  xerte -.->|"planned: serves 0.4.1, VH-14, Name Graphics, VNG-9, and the lobbies UVT-11 packages"| system
  student -.->|"planned: opens the student lobby on Xerte"| system
```

### Text alternative

- Staff open the lobby and the tools on the preview, the unadvertised
  site on GitHub Pages; each tool runs in their own browser. The
  preview is public, so a student can open a tool there too.
- The owner directs the work on GitHub; every push to `main` runs the
  one workflow, which gates every tool and the root, then publishes the
  site to GitHub Pages.
- GitHub Pages serves the lobby at the top and each tool in its folder.
- Xerte is the public home. The owner uploads each release there by
  hand as a flat package; the Finisher's two editions served 0.4.0 on
  2026-12-04 (VH-254). Planned: 0.4.1 (VH-14), Name Graphics' first release (VNG-9), and the
  staff and student lobbies UVT-11 packages, where students start.

## Containers

```mermaid
flowchart LR
  accTitle: UoN Video Tools, containers
  accDescr: In the viewer's browser the lobby links to each of the Finisher's two editions and to Name Graphics, and GitHub Pages serves all of them; the RE in Schools Video Tool, linked from no lobby, is served by GitHub Pages with placeholder media, and planned on Xerte with the project's own, UVT-18; Xerte serves the Finisher's two editions, 0.4.0 when read on 2026-12-04, and serving 0.4.1, Name Graphics and the lobby's staff and student editions, which UVT-11 packages, is planned.
  staff(["Person: a member of University staff"])
  student(["Person: a student"])
  subgraph boundary["System boundary: UoN Video Tools, in the viewer's browser"]
    lobby["Container: the lobby, staff and student editions<br>a static page per edition and home, rendered at build time from lobby/Lobby.tsx, one inline script"]
    finisher["Container: UoN Video Finisher, staff and student editions<br>one TypeScript source built by Vite once per edition, each in its own folder, its job worker inside it, and on the preview and in 0.4.0 its service worker"]
    names["Container: Video Name Graphics<br>a static page that cannot make a graphic yet"]
    reschools["Container: RE in Schools Video Tool<br>a React page built by Vite, its render worker inside it; the project's media from disk, placeholders in git and on Pages, UVT-12"]
  end
  pages["External system: GitHub Pages"]
  staff -->|"opens"| lobby
  lobby -->|"links to each edition's folder"| finisher
  lobby -->|"links to its folder"| names
  staff -->|"uses"| finisher
  staff -->|"uses"| names
  staff -->|"uses, from a local build"| reschools
  student -->|"can use, on the preview"| finisher
  student -->|"can use, on the preview"| names
  pages -->|"serves each from main's build"| lobby
  pages -->|"serves"| finisher
  pages -->|"serves"| names
  pages -->|"serves, with placeholders"| reschools
  xerte["External system: Xerte"]
  xerte -->|"serves both editions, 0.4.0 when read on 2026-12-04, VH-254"| finisher
  xerte -.->|"planned: serves 0.4.1, VH-14"| finisher
  xerte -.->|"planned: serves Name Graphics' release, VNG-9"| names
  xerte -.->|"planned: serves the staff and student editions at play_57302 and play_57303, packaged by UVT-11"| lobby
  student -.->|"planned: opens the student edition"| lobby
```

### Text alternative

- The lobby is static HTML rendered from `lobby/Lobby.tsx`, a page per
  edition and home with one inline script and no service worker: the
  preview's staff edition links the Finisher and Name Graphics here; Xerte's two link each
  released tool's Xerte page, Name Graphics not until it ships; Route
  Plotter is on Xerte.
- UoN Video Finisher is a TypeScript app built by Vite that runs in
  the viewer's browser, its job worker inside it. Its staff and
  student editions, two builds of one source, each have a folder,
  `finisher/` and `finisher-student/`, so neither's service worker
  controls the other's (VH-129). The preview's builds and the 0.4.0
  release add the service worker (VH-161). Its own record draws
  them.
- Video Name Graphics is a static page that says it cannot make a
  graphic yet; its own backlog builds the tool, and its own record
  draws it.
- The RE in Schools Video Tool (UVT-12) is a React page and its
  render worker; its media is on disk, and git and the preview
  hold placeholders.
- Staff open the lobby and use the tools, and a student can use
  any of them on the preview; GitHub Pages serves them all from `main`'s
  build.
- Xerte serves the Finisher's two editions, 0.4.0 when read on
  2026-12-04 (VH-254). Planned: 0.4.1 (VH-14), Name Graphics' release
  (VNG-9) and the lobby's two editions (UVT-11); students open the
  student edition.
- `shared/` is source the tools build in, not a container: it runs
  only inside each tool.
