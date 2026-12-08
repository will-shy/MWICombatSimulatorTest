# Loadout plugin — reference

Reference for the userscript `plugin/import.user.js`. It runs on the game and on the sim site; the
game page reads characters and loadouts, the sim page imports them into the player slots. Bump the
last part of `@version` on every change (Tampermonkey updates from the `prod` branch's raw file).

## Party loadouts (game party page → sim "Load party")

- **Buttons:** a row is added right after the game's party card container (the element whose class
  starts with `Party_partySlots__`; `FindParty_*` is the find-party page and is ignored), one group per
  member, absolutely positioned under its card (cards on more than one line: a plain list with names).
  - **Cards:** every element in the container whose class starts with `Party_partySlot__` (so not
    `Party_partySlots__` or `Party_partySlotMenu__`), outermost only (an occupied card has a wrapper
    around it, an empty one doesn't, so they are not all direct children), edit-mode cards skipped.
  - **Card → member:** by the member's name (`partyInfo.sharableCharacterMap`) appearing in the card's
    text, longest name first. Not by position: the cards are not in `partySlotMap` order. Empty slots
    have no name and get nothing. The member whose id is `state.character.id` is you.
  - Teammates: **Read loadout**, **Read profile**, and **Copy** only once the import is complete.
  - Yourself: no read buttons. Your entry is built from game state: `characterLoadoutDict` at your
    slot's `characterLoadoutID`, through the same `convertStateToLoadoutJson` + highest-owned-item
    step as reading your own character, and cached as `self`. No party loadout selected: a hint, no Copy.
- **Reads go through the game, in the background.** The plugin calls the game's own handlers on its main
  component (found by walking the React fiber up from `GamePage` to the node with `handleViewLoadout`):
  `handleViewLoadout(id, "party")` and `handleViewProfile(name)`. The reply lands in that component's
  `state.sharableLoadout` / `state.sharableProfile`, polled for 6 s. While a read is pending a style
  hides `SharableProfile_modalContainer` / `SharableProfile_modal`; once the reply is caught the game's
  `handleCloseSharableLoadout` / `handleCloseSharableProfile` closes it and the style is removed. No
  socket hook.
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
  loadout: { data, at, slotLoadoutId }, profile: { data, at }, self: { data, at, slotLoadoutId } } }`,
  stored already parsed. A profile the user opens anywhere in the game is cached too. A loadout is only
  cached passively while the party page is showing and the character is in the party: the guild
  trial's View Loadout returns the trial loadout, which is a different one.
- **Stale loadout:** `slotLoadoutId` is the member's `partySlotMap[*].characterLoadoutID` when the
  loadout was read. If the slot names a different id now, they changed their party loadout: Read
  loadout shows ⚠ and the member is not complete. Same check for your own `self` entry.
- **Party snapshot:** `mwi_party_snapshot_v1` = `{ selfId, members: [{ characterID,
  characterLoadoutID, name }], actionHrid, difficultyTier, at }`, in party order, written on the game
  page whenever it changes. Leaving the party keeps the last one.
- **Sim page:** a yellow banner (`#mwi-party-banner`) right after the main page's button row (the one
  with `#darkModeToggle`; page top if missing), not in the plugin panel. It lists every member with
  loaded / no loadout / no profile / loadout changed, and **Load party (ready/total)** fills the sim's
  players 1–5 in party order through one bulk import; incomplete members are skipped with a toast. ✕
  hides it until the snapshot changes (`localStorage` `mwiPartyBannerHiddenAt`).
- **Separate from slot bindings.** Load party only fills the sim's import inputs and clicks Import; it
  never reads or writes the plugin panel's slot bindings.
