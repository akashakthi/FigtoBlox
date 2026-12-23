# Atomic Design for a game interface

Use the user's chosen art direction and the existing library. Keep one master per reusable pattern. Start from an action players actually perform. In a small project, build only the combinations needed for that action. In a shared kit, show the full supported matrix on the existing Components page.

## Build from the player action

| Level | Equipment example | Evidence to leave |
|---|---|---|
| Foundations | Ink, paper, accent, gain, loss, type, spacing, depth, motion | Primitives → semantic aliases → bound fills, strokes and text styles. Check light and dark contrast. |
| Atoms | Glyph, label, marker, separator and focus ring | Swap a glyph and change the label without breaking the hit area. |
| Molecules | Action button, item slot, currency readout and comparison row | Named properties, a longest-label specimen and state variants. |
| Organisms | Item grid, comparison panel, quest row and confirmation dialog | Instances with real data, overflow, loading, empty and failure behavior. |
| Templates | Grid and inspector on desktop, stacked detail sheet on a phone | Pin the action, define insets and keep navigation usable with another input. |
| Screens | Browse, compare, locked, confirm, rejected, accepted, return | Editable Hi-Fi example for each playable state, with corresponding prototype destinations. |

A library is ready when changing a master updates the intended examples. Inspect the instance link and one override. Keep text, art and interactive hit boxes separate. Preserve existing names and IDs unless a migration is requested.

## Separate intent from interaction

Use one component set such as `Button/Action` with independent `Intent` and `State` properties. Give it editable `Label`, and icon visibility and swap properties when an icon is used. Label variants with meaningful values. A shared kit can start with the following six roles and seven states.

| Intent | Example | Guardrail |
|---|---|---|
| Primary | Equip | Highlight the main action in the current context. |
| Secondary | Back | Keep an alternative easy to find without competing with the primary. |
| Success | Accept or Claim | Show the actual grant only after the service confirms it. |
| Danger | Discard or Reject | Use explicit wording. Give destructive actions a safe way out. |
| Warning | Review a shortage | Explain the consequence and route to recovery. |
| Neutral | Cancel | Let the player leave without changing data. |

| State | Behavior to build and check |
|---|---|
| Default | Fixed hit area and legible idle label. |
| Hover | Pointer enters, edge or light changes. Leave restores the previous appearance. |
| Pressed | While pressed, lower the face and shorten its shadow. Release outside cancels. |
| Focused | Controller or keyboard focus gets a visible outline independent of selection. |
| Selected | A persistent mark identifies the active option without relying on hue. |
| Loading | Show progress and block duplicate activation until a response. |
| Disabled | Show why the action is unavailable. No activation or hover reaction. |

**Click is an event.** Keep press feedback on the control and give activation a real outcome. For Figma use interactive variants for hover and press, with an instance click that opens a destination or changes a demo state. Let reviewers hover, hold, click and reset a live example. Verify reaction targets after swapping the component. Use a short dissolve for overlay entry and every exit, including Cancel, close icon, Back, error, retry and success. Retain the originating selection, scroll position and focus when appropriate. Check Present independently of the reaction graph.

**Delivery.** In Roblox, implement equivalent Activated, touch, focus, gamepad confirm and Back behavior. Handle cancellation, repeated requests, reduced motion and server rejection. Preserve developer code on reimport. A Figma reaction does not prove runtime behavior.

## Review before expanding

- Inventory visible controls, repeated panels and icons across every screen. Map each family to a local or approved library master. Explain any intentionally one-off treatment.
- Show the selected reference and one editable screen at source size and thumbnail scale. Test real labels, 44 px targets, 8 px spacing and 12 px text as initial checks after scaling.
- Rehearse opening, choosing, confirming, cancelling, failing, retrying and closing. Read back all destinations and timing. A static button sheet alone cannot demonstrate activation.
- Log what ran in the editor, Present, browser preview, Studio and real devices separately. Keep the user's style choice. A quiet fishing game may use line weight and a ripple where an action RPG uses an ink outline and a deep button edge.
