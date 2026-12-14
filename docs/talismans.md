# Belt and talismans — reference

Ported from upstream (shykai/MWICombatSimulatorTest, `fix-belt` / the `testing` branch's `Test/` build),
with the real belt names from the game data.

## Data

- `src/combatsimulator/data/talismanInfo.json` and `talismanModifierDetailMap.json` come straight from
  `init_client_data.json` (same keys). Only combat modifiers that target combat stats
  (`talismanTypeHrid` `/talisman_types/combat`, `targetHrid` `/talisman_modifier_targets/combat_stat`)
  are used; the skilling ones are ignored.
- Belts are normal equipment (`/equipment_types/belt`, location `/item_locations/belt`) with two combat
  stats: `talismanSlots` and `talismanPower`. Names come from the game data
  (`talisman_belt`, `dragon_belt`, `orions_belt`, `orions_belt_refined`), not upstream's placeholders.

## Rules (kernel `setup.rs` `apply_talismans`, mirrored in `player.js` for the Combat Stats panel)

- A player carries `slottedTalismans: [{ talismanTypeHrid, slotIndex, modifiers: [{ hrid, grade }] }]`;
  `slotIndex` is 1-based.
- A talisman counts only if `slotIndex <= talismanSlots` (from the belt; no belt = 0, nothing counts).
- A modifier is worth `gradeValues[grade - 1] * (1 + talismanPower)`; grade is clamped to 1..6, missing = 1.
- A modifier repeated on the same talisman counts once.
- Normal modifiers add up across talismans. A special modifier (`groupHrid`
  `/talisman_modifier_groups/special`) counts only once: the highest grade across all counting talismans.
- The value is added to every stat in the modifier's `keys` (first letter lowered), on top of the
  equipment total.
- `damageTaken` keeps its base value (a Damage Taken talisman) and adds buffs on top
  (`base + flat + base * ratio`), as upstream's `totalDamageTaken`.

## Special modifiers

Smite, Shatter, Overkill, Echo, Fortify and Consistency exist only on talismans. They are summed as stats
and shown in Combat Stats; their combat effects are a separate kernel port.

## UI

- Belt slot between Back and Charm; every equipment slot list in `main.js` and `importSet.js` includes it.
- Talismans accordion (`#collapseTalismans`, built by `initTalismanSection`): 3 talismans x 4 lines,
  modifier + grade (G1-G6) + value. Talismans past the belt's slot count are disabled; a modifier already on
  the same talisman is greyed out; a losing special modifier shows "only the highest counts". The value
  shown is the base grade value (without talisman power).
- Combat Stats rows: Finisher, the six specials, Talisman Power, Talisman Slots.
- `slottedTalismans` travels in equipment sets, solo/group export and import, and share links.
