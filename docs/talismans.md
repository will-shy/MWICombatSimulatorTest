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

## Special modifiers (kernel `sim.rs`, ported from upstream's combat code)

They exist only on talismans; only the highest grade counts (see above). Values below are the stat value.

- **Consistency:** auto attacks only: min damage = max(min, consistency x max), before the crit roll.
- **Smite:** damage x (1 + smite x min(1, target max HP / 10,000)). Also on the unit's thorns and
  retaliation, scaled by the attacker's max HP.
- **Shatter:** a critical hit adds shatter to armor / resistance penetration. Also on the unit's thorns
  and retaliation when those crit (their crit roll now comes before the penetration maths; RNG order is
  unchanged).
- **Overkill:** when a hit leaves excess damage (mitigated > HP left), excess x overkill goes into the
  unit's pool. The next successful hit that may spend it (auto attacks, parry counters, the first target of
  a cast, never an Echo repeat) deals the pool first as true damage (ceil, capped by HP) and empties it.
  It counts toward life steal and DoT, is recorded as its own `overkill` damage line, and the pool resets
  with the unit.
- **Echo:** after a cast (rolled after blaze and bloom; no roll without echo), chance to repeat the cast
  ability's damage and heal effects at half strength (flat, ratio, armor and overall-resistance parts).
  The repeat has its own hit and crit rolls and no parry, DoT, CC, buffs, pierce, curse, fury, weaken,
  fortify or overkill spending. It costs no mana, is not an extra cast and does not touch cooldowns.
- **Fortify:** every enemy attack on the unit, hit or miss (auto attacks and ability hits; not parry
  counters or Echo repeats), adds a stack, up to 3 (game patch: was 4 and on taking damage). Each stack is
  +fortify armor and fire / nature / water resistance (ratio buffs); all stacks last 5 s from the latest
  attack.

## UI

- Belt slot between Back and Charm; every equipment slot list in `main.js` and `importSet.js` includes it.
- Talismans section (`#talismanSlotsContainer`, built by `initTalismanSection`), above Combat Stats in the third
  column: 3 foldable talismans (the first open) x 4 lines. Modifier and grade (G1-G6) share one row, with the value
  inside the modifier's box. The value, and a special modifier's effect text under the row, include the belt's
  talisman power. Talismans past the belt's slot count are disabled and marked locked; a modifier already on the
  same talisman is greyed out; a losing special modifier shows "only the highest counts".
- Combat Stats rows: Finisher, the six specials, Talisman Power, Talisman Slots.
- Damage breakdowns and logs label the `overkill` line (`combatStats.overkill`).
- `slottedTalismans` travels in equipment sets, solo/group export and import, and share links.
  The loadout plugin fills it from the game, for your own and teammates' loadouts (`docs/plugin.md`).
