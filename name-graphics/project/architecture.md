# Architecture — Video Name Graphics

Updated: 2026-12-24

<!-- pm-next architecture record, specification 3.26 — keep this line -->

<!-- pm-next v3.1's optional architecture record (specification 3.26),
     adopted by VNG-14 on the owner's "retrofit everything in full",
     though the tool runs one container. Never in the base read:
     rules.md's By-task row routes to it, "a container, external
     system, boundary or interface change | project/architecture.md |
     400 | none". A change that adds, removes or renames an external
     system or a container, moves the system's boundary or changes how
     two of them talk updates this file in the same change, and its
     Updated line; so does a person added, removed or renamed, which
     the row does not name. Directories belong in structure.md, not
     here. The checker reads only the envelope: the title, one Updated
     line, ## System context, its one mermaid fence and its ### Text
     alternative. The Containers level is left out: one container, the
     page in the browser. -->

## System context

What runs today is drawn in solid lines: a static page, served by GitHub
Pages as the unadvertised preview, that makes a graphic with the
browser's own encoders for a person to lay over video in Clipchamp. What
later items bring is drawn apart, in dashed lines and marked planned.

```mermaid
flowchart LR
  accTitle: Video Name Graphics, system context
  accDescr: A person making a video opens the page from GitHub Pages, makes a graphic with the browser's encoders and takes the file to Clipchamp; the owner's Xerte upload is planned.
  maker(["Person: a person making a video"])
  owner(["Person: the owner"])
  system["System: Video Name Graphics<br>a static page in the browser that makes a name graphic"]
  pages["External system: GitHub Pages<br>serves the preview from main"]
  encoders["External system: the browser's encoders<br>VP9 for the video and its canvas's PNG"]
  clipchamp["External system: Clipchamp<br>where a person lays the graphic over video"]
  maker -->|"opens the page"| system
  pages -->|"serves the page"| system
  system -->|"makes the graphic as transparent video or a still PNG, in a worker sent pixels, never words"| encoders
  maker -->|"takes the saved file to"| clipchamp
  subgraph planned["Planned, not yet built"]
    xerte["External system: Xerte<br>the public home, VNG-9"]
  end
  owner -.->|"planned: uploads each release"| xerte
  xerte -.->|"planned: serves the page"| system
```

### Text alternative

- A person making a video, staff or student, or anyone through the
  neutral build, opens Video Name Graphics, a static page that runs
  only in their browser and makes a name graphic from a short form.
- GitHub Pages serves that page as the unadvertised preview, built from
  `main` by the repository's one workflow.
- The page draws the graphic and asks the browser's own encoders to make
  it transparent video, VP9 in WebM by WebCodecs through mediabunny, or
  a still PNG by the canvas (VNG-3's decision). A worker does it, sent
  the drawing's pixels and never the words; nothing typed leaves the
  device.
- The person saves the file and lays it over their video in Clipchamp;
  what Clipchamp accepts is checked by a person.
- Planned, not yet built: the owner uploads each release to Xerte, the public home,
  which then serves the page (VNG-9).
