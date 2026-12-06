/* What's new: the dialog shown once after an update, and the first section of the More page.
   One release per day, newest first: { date: 'YYYY-MM-DD', items: [{ title, text, href? }] }, 1 to 3 items.
   Only what a user would notice: new features, major fixes, data corrections. Rules: AGENTS.md, "What's New". */
RCS.whatsnew = [
  { date: '2026-12-06', items: [
    { title: 'More 1541 fault finding', text: 'New 1541 symptoms from the Commodore service manual: read failures, a head that will not step, faults when warm, write-protect errors and performance-test errors.', href: '#/commodore/c1541' },
    { title: 'More C64 fault finding', text: 'New C64 symptoms for RESTORE and reset, the Datasette, cartridges, OUT OF MEMORY and faults that start after warm-up.', href: '#/commodore/c64' },
    { title: 'Read-chain and reset chip pinouts', text: 'Pinouts for the 1541 read chips (592, 311, 9602) and the C64 556 reset and RESTORE timer.', href: '#/commodore/c1541' },
  ] },
  { date: '2026-11-21', items: [
    { title: 'JiffyDOS sheet', text: 'Every JiffyDOS command on the C64, C128, 1541, 1571 and 1581 Ref pages, with bench notes for telling it is installed.', href: '#/commodore/c64/quickref?at=jiffydos' },
  ] },
  { date: '2026-11-02', items: [
    { title: 'Every chip outlined on photos', text: 'All 27 board photos outline and label every chip except basic logic, with a photo for every C64 board revision but one.', href: '#/commodore/c64' },
  ] },
  { date: '2026-11-01', items: [
    { title: 'First boot checklist', text: 'Every Ref page opens with what the machine boots to and a short checklist to run after a repair.', href: '#/commodore/c64/quickref?at=first-boot' },
  ] },
  { date: '2026-10-31', items: [
    { title: 'Board revisions', text: 'Pick the exact board for the C64, 1541, Apple IIe or Spectrum, and chip locations follow it.' },
    { title: 'ROM checksums', text: 'CRC32 and SHA-1 for 135 ROMs on 33 machines, for checking a ROM dump or a replacement chip.' },
    { title: 'Bench tools', text: 'Signal lookup, a pin table, a PAL/NTSC choice, chip rotation, arrow-key pin stepping and a keep-awake switch.' },
  ] },
  { date: '2026-10-30', items: [
    { title: 'Board photos', text: 'Licensed photos for 20 machines, with chips outlined and a way to find any chip on the photo.' },
    { title: 'Scope traces and troubleshooting', text: 'Expected waveforms, clock trees, replacement parts and a first-ten-minutes checklist for every brand.' },
    { title: 'Every fact checked', text: '10,141 items checked against their sources; anything unproven is marked UNVERIFIED.', href: '#/glossary?term=unverified' },
  ] },
  { date: '2026-10-29', items: [
    { title: 'Retro Bench launches', text: 'Chip pinouts, ports, power and quick reference for 8-bit machines. It installs as an app and works offline.' },
  ] },
];
