# Shelter Studio · 4 × 3 m

[Open the interactive model](https://marcin-xikh-g.github.io/PrivateWebs/shelter/)

Use the header selector to compare six concepts from the same camera angle. The nominal roof footprint excludes gutters. Six posts sit on a 3.50 × 2.50 m grid with a middle post on each long side. Check doorway clearance, threshold height, foundations and runoff on site.

## Timber budget in Poland

Estimated gross PLN as of 25 December 2026. **The timber total already includes roof boards.** These are material comparisons only. No installation, delivery, structural design, foundations, connectors, treatment, roofing, glazing, flashing or drainage is included.

| Design | Roof boards | Board volume (m³) | All wood (m³) | Boards (PLN) | All timber (PLN) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 · Mono-pitch | 24 | 0.283 | 1.214 | 439 | 2,579 |
| 2 · Hip roof | 56 | 0.348 | 1.429 | 539 | 3,027 |
| 3 · Butterfly skylights | 32 | 0.167 | 1.095 | 259 | 2,394 |
| 4 · Split gable | 32 | 0.305 | 1.193 | 473 | 2,515 |
| 5 · Split gable with short stock | 64 | 0.304 | 1.235 | 471 | 5,132* |

Volumes are model quantities before the purchasing allowance. Counts refer to pieces in the model. A mill may cut several pieces from a longer board. Hip boards are rectangular blanks before diagonal trimming.

- [Tartak Imielin price list, 14 December 2026](https://tartakimielin.pl/cennik/) gives 1,353 PLN/m³ for 25 mm dimensioned boards and 2,091 PLN/m³ for solid structural timber. These are comparison rates from outside Lublin.
- [GL24 supplier listing](https://www.olx.pl/d/oferta/drewno-klejone-bsh-swierk-gl24-klasa-si-wizualna-120x120-brutto-CID5216-IDZMDRz.html) gives 4,551 PLN/m³ for one finished glulam section. The asterisk marks a rough benchmark applying this price to all framing in design 5. Obtain a custom quote for short stock. At the solid timber rate its equivalent wood volume plus decking would cost about 2,613 PLN before special processing. Neither figure prices the manufacture of beams from your own offcuts.
- To recalculate, multiply the unrounded board volume by 25/24 to allow for buying 25 mm stock for 24 mm boards. Multiply by the board rate. Add the remaining volume times the frame rate. Multiply the sum by 1.10 for an assumed 10% allowance. Round once to whole PLN. Replace the rates with local quotes. For owner-supplied timber, price grading, drying, milling, rejects and transport separately.

## Choosing a design

1. **Mono-pitch** has a 15% slope, 450 mm fall, eight standing seam panels and a single gutter. Check the high edge against windows and the low edge against headroom.
2. **Hip roof** has four 40% slopes, a short ridge, hip rafters and perimeter gutters. Ask for the diagonal cuts, caps and gutter corners as separate quote items.
3. **Butterfly skylights** has two inward slopes at 28% and two 600 mm bands of glazing along the central valley. Sixteen panes replace part of the decking. Ask for glazing, maintenance access and emergency overflow pricing before comparing totals.
4. **Split gable** has 23% and 43% slopes separated by a roughly 470 mm glazed step. Check flashing, local snow accumulation and the support of the raised edge.
5. **Split gable with short stock** uses 64 decking modules and shows longer members as layers of short pieces. The longest modelled wood piece is about 972.5 mm. The assembled members span more than one metre. The 313 timber pieces illustrate material use only. The model omits machining losses at finger joints and does not specify joint placement, adhesive, strength class or manufacturing tolerances. Have a qualified producer assess stock suitability and confirm the finished product. See [EN 14080](https://sklep.pkn.pl/normy/pn-en-14080-2013-07p.html). Staggering butt joints and adding screws does not establish beam capacity.

6. **Architectural split gable** adds asymmetric roof planes, glazed gable screens, vertical fins, cross ties and a glazed step. Rafter cards identify proposed bearing and cut locations. Exact notch geometry, screen seals and load paths remain unverified. Use the live Materials panel for preliminary quantities; the budget table does not yet include this design.

All designs are visual concepts for quotes. Have a structural engineer verify loads, bracing, connections, spans, uplift and foundations before building. The CSV is a model inventory, not a fabrication schedule.

## Using the studio

- Drag to rotate, right-drag to pan and scroll to zoom. Use the camera menu, dimensions, full screen and exploded view to inspect a design.
- Select a part on the canvas or in Parts. Isolate it, review similar parts, leave a note or mark it for follow-up. Layers can hide the roof or colour the model by status.
- Decisions tracks answers independently from part status. Download the Markdown brief with outstanding questions. Quotes compares gross prices and highlights missing scope.
- Materials groups wood by dimensions and exports all parts to CSV. Download a JSON backup for each design before clearing browser storage. Restore it with the matching design selected. The original single-slope project is read from the previous local storage key on the same origin. Data stays in the current browser profile.
- The previous page redirects here. The app uses plain HTML, CSS and JavaScript. Run `node tests/shelter.cjs` from the repository root to check model geometry, rendering, part selection, storage isolation and the one-metre limit.
