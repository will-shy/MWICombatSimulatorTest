# Loadout plugin — reference

Reference for the userscript `plugin/import.user.js`. It runs on the game and on the sim site; the
game page reads characters and loadouts, the sim page imports them into the player slots. Bump the
last part of `@version` on every change (Tampermonkey updates from the `prod` branch's raw file).

## Party loadouts (game party page → sim "Load party")

- **Buttons:** every member card on the game's party page (`div.Party_partySlot__*`, not in edit mode,
  not `FindParty_*`) gets three buttons: **Read loadout**, **Read profile** and **Copy**. Copy shows
  only when the member's import is complete (see below). The card's name
  (`CharacterName_name`) is matched to `partyInfo.sharableCharacterMap` to get the character id.
- **No socket hook.** Reading calls the game's own handlers on its main component (found by walking
  the React fiber up from `GamePage` to the node with `handleViewLoadout`): `handleViewLoadout(id,
  "party")` and `handleViewProfile(name)`. The game puts the reply in that component's
  `state.sharableLoadout` / `state.sharableProfile`; the plugin polls it (6 s). This also opens the
  game's own window, as clicking the game's menu would.
- **What comes from where:**
  - `loadout_shared` (context `party` = the loadout the member has selected for group combat): gear,
    abilities with their levels (`equippedAbilities[].level`, `slotNumber` 1 = special slot),
    food/drinks (`combatConsumables`, split by item name: coffee/tea = drink), triggers.
  - `profile_shared`: only the 7 combat levels, house rooms, combat shrines (`guildBuffLevelMap`
    `*_combat`) and achievements. Never its gear, abilities, consumables or triggers: those are what
    the member wears right now, often a skilling set.
  - A teammate's import always carries `guildShrine` and `abilityLevels` (the equipped ones), so
    `convertLoadoutToImportFormat` never fills them from your own page.
  - Only the 5 equipped abilities' levels are known for a teammate.
- **Cache** (GM storage, shared by both sites): `mwi_party_shared_v1` = `{ [characterId]: { name,
  loadout: { data, at, slotLoadoutId }, profile: { data, at } } }`, stored already parsed. A profile
  the user opens anywhere in the game is cached too. A loadout is only cached passively while the party
  page is showing and the character is in the party: the guild trial's View Loadout returns the trial
  loadout, which is a different one.
- **Stale loadout:** `slotLoadoutId` is the member's `partySlotMap[*].characterLoadoutID` when the
  loadout was read. If the slot names a different id now, they changed their party loadout: the Read
  loadout button shows ⚠ and the member is not complete.
- **Yourself:** your own card uses your saved loadout with your slot's `characterLoadoutID` (full data:
  all ability levels, your own extras); it falls back to the read loadout + profile like a teammate.
- **Party snapshot:** `mwi_party_snapshot_v1` = `{ selfId, members: [{ characterID,
  characterLoadoutID, name }], actionHrid, difficultyTier, at }`, in party order, written on the game
  page whenever it changes. Leaving the party keeps the last one.
- **Sim page:** the panel shows the party with ✓/✗ per member and a **Load party** button: members go
  into slots 1–5 in party order through one bulk import; incomplete members are skipped with a toast.
  The slot bindings become this party (teammates bind as `{ shared: true, charId }`, resolved from the
  cache), so auto-load on panel open brings the same party back.
