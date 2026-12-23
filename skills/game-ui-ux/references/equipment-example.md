# Small UI example — equipment comparison

When a layout decision is unclear, make a small original specimen using realistic data. Use the game's actual visual language. Here is a low-fidelity starting point for a player deciding whether to equip an item.

```text
Equipment                                          Close
┌─────────────────────┬─────────────────────────────────┐
│ Swords       3 / 24 │ Reef Blade                      │
│                     │ Rare · One-handed               │
│   Harbor Saber      │                                 │
│ > Reef Blade        │             Current     New     │
│   Tide Cutter       │ Attack          18       24  +6 │
│                     │ Speed           12       10  -2 │
│                     │                                 │
│                     │          [ Equip Reef Blade ]   │
└─────────────────────┴─────────────────────────────────┘
```

- On a phone, try a detail sheet. Back restores the selected row and scroll offset. On a controller, make the initial focus and return path visible.
- If art direction needs comparison, generate original concept images for a persistent side panel and a character-first alternative. Keep the same item data. Compare readability, player focus and tap reach. Ask the designer to choose before committing to a visual direction.
- For an editable specimen use `Items_scroll`, `ItemDetails`, `StatRows_list` and `Equip_button`. Separate any decorative illustration from live labels and controls.
- Show pending, accepted and rejected examples. A prototype may simulate the response. It cannot grant equipment.
- Record which content is illustrative, the source of any artwork and what still needs testing. The example is optional and does not prescribe a particular game theme.
