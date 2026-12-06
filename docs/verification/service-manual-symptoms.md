# C64 and 1541 symptoms from the service manual troubleshooting guides (2026-12-06)

## Where the leads came from
A paper chart picked up at VCF Midwest: "The Commodore Diagnostician II" (Ian Perry, Sept 1989): Reference Aid #6 (C64/C128) and the 1541 sheet. The chart is a secondary source and says it may not be reproduced, so nothing was copied from it. It was used only as a list of leads. Every row added here cites a Commodore document.

## Primary sources
- C64/C64C Service Manual 314001-03 (Mar 1992): troubleshooting guide, PDF pp. 18-20; reset logic, PDF p. 9; cassette interface, PDF p. 15; parts lists, PDF pp. 23, 30, 37-38, 44, 50.
- 1540/1541 Service Manual 314002-01 (Nov 1985): troubleshooting guide, PDF pp. 19-20; read amplifier circuits, PDF p. 15.
- 1541 User's Guide: error 26, WRITE PROTECT ON, PDF p. 59.
- Schematics: 326106 sheet 1 (C64 U20 556); 251748 rev. E sheet 3 (1541 UF3/UF4 592, UE4 311, UD4 9602, UA1 74LS14, UD1 7406, Q8-Q11).
- Board parts lists: Technical Manual 990445 pages 1541-22 (1540048-01) and 1541-30 (1540008-02); 1541-33b (250448).
- Datasheets: Philips NE592 853-0911 (1992) p. 1; TI LM311 SLCS007K p. 3; National 9602 TL/F/6611 p. 1 (cross-checked against Fairchild DS006611); TI NE556 SLFS023I p. 2.

## Where the chart and the primary sources disagree
- C64 RESTORE dead: the chart points to the 6510 and the KERNAL ROM. The service manual points to U20 (556), and so does the schematic: timer 1 makes the RESTORE pulse to /NMI through 7406 U8.
- 1541 write protect: the chart prints "ERROR #25". The DOS error is 26, WRITE PROTECT ON (User's Guide); 25 is a write-verify error.
- Chart cross-reference for the C64E: it places the RAM at U9, U10, but U9 is the SID; the 250469 parts list has the RAM at U10, U11. It lists a 6581 SID where the 250469 normally has an 8580. Its "C64/64C" column uses breadbin numbering for both. The chart's cross-reference was not used.
- 1541 "drive fails to read": the chart adds the 325572 to the manual's 311, 9602 and 592s. The 325572 is kept as the last suspect because it receives the read data (D-IN, pin 24).

## Board coverage
- 556: U20 on 326298, 250407, 250425 and 250466 (parts lists). The 250469 has none: there a 74LS14 (U23) and a 7406 (U22) handle the reset. The KU-14194HB was not checked, so the 556 is not mapped to it.
- 1541 read chain: UF3, UF4, UE4 and UD4 on the 1540048 and 251748 (250442/250446) short boards. Long board 1540008: UH5 and UH7 (592), UH4 (311), UG3 (9602), from the parts list. The schematic scan's first 592 label reads UH5 or UH6. On the 250448 (1541C), the read/write hybrid UD1 (251853) replaces all four chips. On the 1541-II, one R/W amplifier chip (CX20185) replaces them; the schematic says U12 and the addendum parts list says U14.

## Marked verify
- C64 "Cartridge does not start": the PLA's role comes from Commodore's circuit theory, but no Commodore troubleshooting guide lists this symptom.
