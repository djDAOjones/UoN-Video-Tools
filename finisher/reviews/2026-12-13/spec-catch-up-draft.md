# Specification catch-up: a draft for the owner's approval (2026-12-13)

`docs/01-specification.md` changes only with your approval (`project/rules.md`). Three wish lines ask for it to catch up with what has shipped. This draft covers all three in one pass, because VH-257.1 needs the student edition (VH-129.6) to be in the specification first:

- **VH-129.6:** the two editions. The specification still describes one page with a "Staff video" / "Student submission" switch.
- **VH-257.1:** Other video's plain title card, with Title and Subheading.
- **VH-255.2:** a file slightly over the peak limit has its sound remade instead of being refused.

**Word budget:** the specification is at 8,189 words against a budget of 8,200. These edits bring it to 8,439. Approving them means raising the budget to 8,500 in `project/rules.md`, or asking me to cut words elsewhere.

Each change shows what the text says now, then what it would say.

## 1. §1

**Now:**

```text
non-technical University of Nottingham
staff take
```

**Would say:**

```text
non-technical University of Nottingham
staff, and students (§2), take
```

## 2. §2

**Now:**

```text
- **Also students** (PLAN-1, VH-131): a student handing in a video as
  coursework. A switch below step 1, "Staff video" or "Student
  submission", says which; it opens on Staff video and is remembered in
  this browser.
```

**Would say:**

```text
- **Also students** (PLAN-1, VH-131, VH-129): a student handing in a
  video as coursework, or making another. Students have their own
  edition, built from the same source with its own name, help link,
  feedback form and statement; the staff edition makes staff videos
  only and has no switch. The student edition's switch below step 1
  reads "Coursework submission" or "Other video", opening on Coursework
  submission unless this browser last chose Other video. Where this
  specification says Student submission, read Coursework submission.
```

## 3. §4.1 Internal use only

**Now:**

```text
On a student submission it is always on: a
submission may have no closing, but any closing it has carries the words.
```

**Would say:**

```text
In the student edition it is always on, on
either side: a student's video may have no closing, but any closing it has
carries the words.
```

## 4. §4.1 Title card

**Now:**

```text
A student
submission has its own, below.
```

**Would say:**

```text
Other video, in
the student edition, may open with a plain card instead (VH-257): Title and
Subheading, held to 100 and 80 columns, drawn as this card's title and first
plain line. A student submission has its own, below.
```

## 5. §4.2

**Now:**

```text
Twenty-four files, 3.0 MB in total.
```

**Would say:**

```text
Twenty-four files, 3.0 MB in total, in the staff edition. The student
edition ships twenty, in its site and its offline list alike: no plain tail,
since its every closing carries the words.
```

## 6. §5.2 step 6

**Now:**

```text
   instead, up to 3 dB.
```

**Would say:**

```text
   instead, up to 3 dB.

   A finished file failing only on true peak has its sound made again from
   the source (VH-255), turned down after the limiter by its excess over
   −2.0 dBTP plus 0.3 dB, its picture copied. A remake still over is made
   again, the trim the last plus its own excess plus 0.3 dB, up to three
   remakes. It is kept at or under −2.0 dBTP and within 1.5 LU of
   −16 LUFS; refused when the trim would pass 1.5 dB in all or the loudness
   would leave 1.5 LU.
```

## 7. §9.1 switch

**Now:**

```text
Below step 1, a switch
chooses "Staff video" or "Student submission" (VH-131, VH-216). It opens on Staff video,
is remembered in this browser and is never locked, so switching keeps the video,
```

**Would say:**

```text
In the student edition a switch
below step 1 chooses "Coursework submission" or "Other video" (VH-131, VH-216, VH-129),
opening as §2 says. It is never locked, so switching keeps the video,
```

## 8. §9.1 defaults

**Now:**

```text
a clean-cut blue closing and the
larger file.
```

**Would say:**

```text
a clean-cut blue closing and the
larger file; the student edition starts on the smaller file at every load.
```

## 9. §9.1 step 3

**Now:**

```text
   at first, shows Title, Department, Authors and Date while ticked (§4.1).
```

**Would say:**

```text
   at first, shows Title, Department, Authors and Date while ticked (§4.1);
   under Other video it shows Title and Subheading, nothing filled in, and
   Create refuses it ticked with both empty.
```

## 10. §13 criterion 2

**Now:**

```text
   alone.
3. The loudness meter
```

**Would say:**

```text
   alone. A file remade for its peak (§5.2, step 6) is held to ±1.5 LU, and
   the page says so beyond ±1 LU.
3. The loudness meter
```
