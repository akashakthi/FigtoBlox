# Achievement reference prototype

**Current version:** [editable remake](https://www.figma.com/design/IB7GdbF5qGpPx1fSVujgr7/Learn-Roblox-To-Figma?node-id=10-346) / [prototype](https://www.figma.com/proto/IB7GdbF5qGpPx1fSVujgr7/Learn-Roblox-To-Figma?node-id=10-346&starting-point-node-id=10%3A346). Frame `Achievement_Native_Test` (`10:346`) recreates text, rows, panels, buttons and two scroll areas from scratch. [Generated assets](generated/README.md) provide separate medal/icon/border/background decoration, at the user's request. The original screenshot is only a visual reference. Primitive placeholder ornaments are archived; current native interactions are in `NativePrototypeDemo.client.luau`. Both Claims and both scroll panels passed actual Figma Present interaction. Current receipt/evidence is `achievement-native-ledger.json`; see the [verification report](../../docs/RESPONSIVE_MOTION_VERIFICATION.md).

Final export: 151 nodes, 28 decorative images, 12 motions, zero warnings, code `NATIVE`, rev 4 applied. The actual client Play suite passed 12 checks, all 28 images loaded, and a separate mouse Back click reset the demo. Root sizing was 1141×641.8125 in a 1141×674 viewport. [AchievementPrototype.rbxm](AchievementPrototype.rbxm) is the complete final ScreenGui (66,967 bytes), including runtime modules and the scoped presentation adapter. Insert into StarterGui to reuse this test; asset loading still depends on Roblox permissions/availability. Claims are local demo feedback and grant no currency.

The earlier screenshot-crop proof below is retained as a historical checkpoint; it is not the current requested implementation.

Private test fixture, 18 October 2026. `reference.png` is the user's supplied 1920×1080 Genshin achievement screenshot. Artwork rights remain with their owners; this fixture is not an original reusable game art pack.

- [Figma design](https://www.figma.com/design/IB7GdbF5qGpPx1fSVujgr7/Learn-Roblox-To-Figma?node-id=6-24)
- [Figma prototype](https://www.figma.com/proto/IB7GdbF5qGpPx1fSVujgr7/Learn-Roblox-To-Figma?node-id=6-24&starting-point-node-id=6%3A24)
- Default `6:24`, hover `6:97`, pressed `6:170`, claimed `6:243`.
- Export: Scale, Design 1:1/shrink-only, 54 nodes, 20 images, 10 button motions, no exporter warnings. Scroll `6:26` has eight rows and 1242 px content inside an 814 px window.

## What is native

The right scrolling frame, row containers, two Claim buttons, six category buttons, Back, scroll-next, added demo text and notice are native. Most original artwork and typography are screenshot crops; the background is the supplied reference. Three extra rows provide scroll content. This is a faithful **hybrid** prototype, not an entirely editable/native reconstruction or proof of identical font rendering.

The first Claim path was exercised in Figma Present: hover/press/claimed, then scroll to extra rows. Roblox imported the same frame into `StarterGui.Framewisp_Live_Achievement_Reference_Test`; a real Play mouse click changed Claim to Claimed and showed the local prototype notice. The receipt is seq 15, rev 1, applied, code `ACHIEVE`.

`PrototypeDemo.client.luau` is a scoped presentation adapter installed under that ScreenGui as `AchievementPrototypeDemo`. It provides local claim state, category selection feedback, reset and cancelable scroll-next, honoring reduced motion. It does not grant currency, call remotes, save data or implement new category content. Native Figma reactions are not generally exported by FigtoBlox; this adapter connects this particular requested demo.

## Evidence and remaining checks

Local evidence under ignored `bridge-local/data/` includes `achievement-ledger.json`, `achievement-prototype-evidence.json`, `achievement-figma.png`, `achievement-prototype-claimed.png`, `achievement-prototype-scroll.png` and `achievement-roblox-claimed.png`.

At the last Play capture, one visible row image failed to fetch with HTTP 502 (`rbxassetid://87200432534017`); two offscreen instances sharing another image were also not loaded. Upload success is not rendering success. Further asset retry and Roblox scroll/reset/reduced-motion checks are pending because the Studio MCP topology connection timed out. Figma scrolling and the separate motion runtime checks succeeded; they do not substitute for those pending fixture checks. See [the verification report](../../docs/RESPONSIVE_MOTION_VERIFICATION.md).
