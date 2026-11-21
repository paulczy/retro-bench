# JiffyDOS sheet

Added 2026-11-21 from a printed quick reference card the owner supplied (by @CommodoreSam). The card set the
scope only. Every line was checked against a primary source and cites it:

- **JiffyDOS User's Manual V6.01** (Creative Micro Designs, 1989), the retypeset searchable edition from
  Jim Brain's go4retro page (https://www.go4retro.com/?p=54). Printed page numbers equal PDF page numbers.
  The page asks for links to it only, never to the PDF files, so the app links the page and puts the page
  number in the label.
- **CMD FD-Series Disk Drives User's Manual, 4th ed.**, for the three CMD partition commands on the card,
  which the JiffyDOS manual does not cover: `@$=P` (PDF p. 50), `@CPn` (p. 45), `@CD:dir` (p. 55).

## Shown on
C64 and C128 (the computers it was sold for that are in the app), and the 1541, 1571 and 1581 drives.
The manual does not cover the VIC-20, so it has no sheet.

## Checks against the scans
- The text layer of the searchable PDF drops some key symbols. These were read off the rendered pages:
  load and run BASIC is `↑` (p. 34), save is `←` (p. 34), load and run ML is `£` (pp. 34-35), and the
  key that may replace SHIFT in SHIFT+RUN/STOP, and that is held with reset to reach 64 mode, is C= (pp. 28, 35).
- The command summary (p. 50) prints the ML load-and-run as `|filename`. The description (pp. 34-35) shows
  `£`, the key on a C64. The sheet uses `£` and says p. 50 misprints it.
- The card lists `SYS 58551` as "re-enable F-keys". The manual (p. 44) says it restores the function keys
  and the commands in 64 mode; `SYS 58451` restores the commands only.

## Added beyond the card
Bench notes (sign-on text, the drive's `73,` power-up message, 1571/1581 auto-select, the Datasette
`ILLEGAL DEVICE NUMBER ERROR`, switching Kernals live, copy-protected loads, GO64 and the 1571), plus `'`
verify, `@B`, `@G`, `@L`, `@N2`, listing freeze keys, `@P` device and secondary address, the
default-device override `@"...",9`, and 1581 partitions `@/0:name` and `@/`.
