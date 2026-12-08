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
- **Which data a member's import uses** (`partyMemberImport`), first that applies:
  1. their `self` entry, written by that character's own game tab from game state, when its
     `slotLoadoutId` is the loadout their party slot names now;
  2. the plugin's saved loadout of that character with that id (your own characters);
  3. the read loadout + profile.
  With several of your own characters in the party, each open in its own game tab, every tab writes
  its own `self` entry to GM storage, so all of them count everywhere and survive a refresh. Their cards
  get no read buttons ("from its own game tab").
- **Stale loadout:** `slotLoadoutId` is the member's `partySlotMap[*].characterLoadoutID` when the
  loadout was read. If the slot names a different id now, they changed their party loadout: Read
  loadout shows ⚠ and the member is not complete. Same check for your own `self` entry.
- **Party snapshot:** `mwi_party_snapshot_v1` = `{ selfId, members: [{ characterID,
  characterLoadoutID, name }], actionHrid, difficultyTier, at }`, in party order, written on the game
  page whenever it changes. Leaving the party keeps the last one.
- **Sim page:** a yellow banner (`#mwi-party-banner`) right after the main page's button row (the one
  with `#darkModeToggle`; page top if missing), not in the plugin panel. It lists every member with
  loaded / no loadout / no profile / loadout changed, and **Load party (ready/total)** fills the sim's
  players 1–5 in party order through one bulk import; incomplete members are skipped with a toast.
  Every member's set gets the party's zone (`actionHrid`) and no `simulationTime` (the page's duration
  stays); after the import the zone and difficulty selects are set to the party's zone and tier when
  the zone is in the zone list (a dungeon is skipped). ✕
  hides it until the snapshot changes (`localStorage` `mwiPartyBannerHiddenAt`).
- **Duration:** the plugin's fallback `simulationTime` for its own loadouts is 100 (the game has none),
  matching the sim page's default.
- **Group export / share** (sim page, `src/main.js`): the group JSON carries `zone` and `difficultyTier`
  beside the player slots `"1"`..`"5"`. Import (and opening a share link) applies both and writes the
  zone into every player's set, since a player's own `zone` is applied whenever their tab opens.
  `playerDataMap` itself only holds the player slots; exports without the two keys still load.
- **Separate from slot bindings.** Load party only fills the sim's import inputs and clicks Import; it
  never reads or writes the plugin panel's slot bindings.
