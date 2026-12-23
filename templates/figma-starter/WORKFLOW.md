# City Watch · Example and review log

Design lead · Windows · Figma Desktop and Edge · Simulated game data

Start from [the brief](PRD.md), review [the library](SYSTEM.md) and use [the walkthrough](README.md). The ten pages are an example. On a smaller project, reuse one page and sections.

## From the brief to an inspection

| Stage | What happened | Reuse on another project |
|---|---|---|
| W1–2 | A returning player prepares for a patrol. Compare Reef Blade against Patrol Saber, then equip or return. The server owns the loadout. | Pick a player action, the data owner and a failure case. |
| W3–4 | The owner supplied an anime RPG reference. Bag prioritizes the grid, category rail and fixed details. The reference images remain outside this kit. | Identify what the player must see first. Give every route an exit. |
| W5–6 | Open 03 for grayscale layouts and 01 for studies A–C. No individual study was selected. D-01 records the later Bag direction. | Retain alternatives until the designer chooses. Use original art and the same item data when comparing layouts. |
| W7–8 | See 04–06 for tokens, local masters and screens. The 1920 × 890 Bag preserves the rail and fixed sheet. In the 1440 × 900 adaptation the grid and signed changes take priority over the wallet. | Compare the approved frame and adaptation at 100% and 25%. At thumbnail size verify selection and action hierarchy. Read fine text at actual size. |
| W9 | Start 07 from HUD or Browse. All 32 playable states also have editable examples on 06. Try the separate browser input exercise for scroll and focus tests. | Read back every destination and exercise cancellation and recovery. Check Present separately. |
| W10 | A hybrid, scale, fit preview of Equipment_panel on 05 produced 157 nodes including 26 TextButtons, 43 TextLabels, one ScrollingFrame and 27 ImageLabels. Three shadow silhouette warnings. No motion metadata on this slice. | Stop at preview for this run. Keep foreground controls editable and re-export if shadow silhouettes change. Add runtime motion and server bindings separately. |

## Layout and input

Insets below are authored design margins. Check target safe areas in the actual game. The reference layouts are separate from the responsive browser exercise.

| Layout | Horizontal margin | Adaptation |
|---|---:|---|
| 1440 × 900 desktop | 54 | Six columns, inspector at right, persistent Equip. Wheel or keyboard. |
| 844 × 390 phone | 42 | Compact side-by-side panels. Scroll inside the grid. Reserve space at both ends for cutouts. |
| 390 × 844 portrait | 20 | Move the inspector under the grid and keep the primary action reachable. |
| 1024 × 768 tablet | 36 | Retain both panes when switching between touch and controller. |
| 1920 × 1080 console | 96 | Larger type and action glyphs. Use a separate focus outline and selection check. |

In equipment.html, the initial selection is slot 03. Arrows or D-pad move focus. Enter or A selects. E or X opens confirmation. Escape or B cancels, then returns to the HUD outside the dialog. A rejected operation leaves the current item unchanged. Retry reopens confirmation. After cancel, restore focus to Equip and retain grid scroll. After success, return focus to the newly equipped slot. Native dialogs constrain keyboard focus. Reduced motion removes transitions.

Edge measurements in CSS pixels for the input exercise, including a 48 px minimum target and 8 px minimum horizontal gap. The smallest CSS text is 13 px.

| Viewports | Observed minimum target | Gap |
|---|---:|---:|
| 667 × 375, 844 × 390, 390 × 844 | 48 | 8 |
| 932 × 430, 1024 × 768, 1366 × 768 | 48 | 9, 10, 14 |
| 1920 × 1080, 2560 × 1080 | 62, 66 | 19, 20 |

At 844 × 390 the last row required scrolling. At 667 × 375 the more compact grid fit, so the scroll regression uses 844 × 390. Tests switched controller events, mouse and keyboard at the same viewport. A separate touch emulation switched to keyboard with reduced motion. Controller input used injected standard gamepad events. Physical phone cutouts, TV distance, a real controller, Studio Play and Figma Present remain unverified.

## Review findings

| Screen and severity | Observed player or designer impact | Correction and retest |
|---|---|---|
| 06 · High | Device examples had detached artwork and buttons. A library update could miss all five layouts. | Bind controls and art. The live validator found 638 expected instance links in 06 and 439 in 07. |
| 05 · High | Intent was missing from the basic button examples. Reject and Cancel looked alike. | Add a 6 × 7 matrix and six interactive pairs. Check each master, event target and label. Confirm red Reject, green Accept and neutral Cancel in the captured dialog. |
| SET-01 · Medium | Reusing the arrow for a square close control distorted the silhouette. | Split Close from Back. The settings capture now shows a red cross and the readback checks its master. |
| INV-01 · High | No cancel during equip simulation. Players were forced to choose a response. | Add Cancel, restore selection and test rejection, retry and success in the browser. |
| DLY-01 and SHP-01 · Medium | Generic scenery lost the originating task. Exit timings were inconsistent. | Render the parent under each gallery overlay. Check all 236 click reactions for 220 ms dissolves, including six formerly implicit exits. Confirm timing visually in Present before acceptance. |
| 05 · Medium | The last surface sample extended past the shelf. | Increase shelf height and validate every child against its bounds. |

## Acceptance rubric

| Dimension | Evidence and limits |
|---|---|
| Art direction · 14/15 | Reviewed Bag at source size and thumbnail. Keep the illustrated icons, dark category rail and yellow action. |
| Hierarchy · 14/15 | Selection corners and the action remain visible when reduced. |
| Layout · 9/10 | Compact and full layouts have no intersecting boards. Native scroll exposes the next row. |
| Typography · 8/10 | English walkthrough fits 114 boards. Long translations and Studio fallback still need checks. |
| Contrast · 9/10 | Automated checks cover foreground and background roles. Signs, labels and selection marks carry meaning. |
| Components · 9/10 | Local master links, bound colors and button overrides checked. |
| Interaction · pending | Browser flows and reaction readback passed. Verify Present playback and focus before scoring. |
| Responsive design · pending | Browser matrix passed. Real device input and controller distance remain open. |
| Export · preview only | Review the three image warnings. No receipt, runtime checks or reimport authorized. |
| Organization · 5/5 | Ten pages, two entry points and a separate design gallery. |

Do not compute a release score until the outstanding checks are complete. The browser exercise demonstrates client behavior only.

**Genre comparison.** For a quiet fishing simulator the same comparison becomes a tackle drawer. Put the fishing spot and selected lure first, use a short horizontal tray and show depth and line strength in plain language. Keep signed differences, a focus outline and safe cancellation. Replace the ink burst with a simple inline catch receipt. This is a design critique, not a second implemented game.

**Resume.** In Figma Present, try the button samples, then start Browse. Scroll, choose Reef Blade, cancel, reject, retry, accept, and confirm the return position. In Shop and Upgrade, test the cross and Cancel. Claim a Daily reward. Record any flash or instant exit, the source control and the expected destination. Leave Studio untouched unless a new request authorizes delivery.
