# City Watch · UI/UX brief

**v0.1 · Design example · Draft**

A returning player prepares for a rooftop patrol in an anime RPG. They need to compare a weapon, upgrade it and collect a daily reward without losing their place. Use **Main HUD** for the full demo or **Browse** for a quick inventory test.

| Screen | Player task | Prototype result |
|---|---|---|
| HUD-01 · Home | Read level, gold and gems. Choose a destination. | Fight opens a simulated victory with Home and Daily exits. |
| INV-01 · Bag | Filter 24 items, select Reef Blade in slot 03 and compare ATK 18 → 24 and SPD 12 → 10. | A locked bow explains level 12. Equip waits for a simulated response. Reject restores selection. Accept shows the new stats. |
| CHR-01 · Character | Review the equipped weapon and gear. | Open Bag or Upgrade. |
| UPG-01 · Upgrade | Review +4 attack for 500 gold and two scrolls. | Confirm or cancel. A shortage offers Shop or Back. |
| SET-01 · Settings | Change music, graphics and reduced motion. | All eight combinations have a visible state. Done returns home. |
| DLY-01 · Daily | Claim the completed patrol or go to another task. | Reward shows 500 gold and 30 activity. The claimed state disables the action. |
| SHP-01 · Shop | Review the price of a scroll or crest. | Confirm the scroll, cancel without spending, or inspect the missing gems for the crest. |

## Review in five minutes

1. Open Bag → Reef Blade → locked bow → Back. Check that the previous selection remains.
2. Equip → Reject → Back → Equip → Accept → Return → Character → Upgrade. Test Cancel and Enhance.
3. Open Daily → Claim → Continue. Check the inactive Claimed control and 50/100 activity.
4. Follow Upgrade → Try shortage → Shop. Test both prices and return home.
5. Toggle each setting, then complete the training result and return to Daily.

Use flat white comparison panels, dark ink edges, yellow primary actions and blue alternatives. Keep the stat change legible without color. Test touch reach, controller focus and navigation after dismissing pop-ups. See 03 for wireframes, 04 for button depth, 06 for device drafts and 07 for the connected demo.

**Scope.** Each branch uses sample data and resets on re-entry. Settings demonstrate selection only. The prototype does not save preferences, run combat, grant items, debit currency or enforce server rules. Production must validate purchases, claims and upgrades on the server and prevent duplicate requests. The 24 tiles illustrate density. Only the named test items and category controls participate in this task.
