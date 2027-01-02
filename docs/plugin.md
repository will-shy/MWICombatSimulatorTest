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
  - Yourself, and your other characters in the party: no read buttons. They come from the plugin's
    character store (`mwi_combat_loadouts_v1`, the same list the plugin panel shows: every character this
    browser has read), the loadout with their slot's `characterLoadoutID`. While you are in a party, your
    game tab re-reads your character (`readAndSaveCurrentPageConfig`) whenever your slot's loadout, or that
    loadout object in game state, or your talismans (`characterTalismanMap`), change. No party loadout selected: a hint, no Copy.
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
    food/drinks (`combatConsumables`, split by item name: coffee/tea = drink), triggers, talismans
    (`slottedTalismans`).
  - `profile_shared`: only the 7 combat levels, house rooms, combat shrines (`guildBuffLevelMap`
    `*_combat`) and achievements. Never its gear, abilities, consumables or triggers: those are what
    the member wears right now, often a skilling set.
  - A teammate's import always carries `guildShrine` and `abilityLevels` (the equipped ones), so
    `convertLoadoutToImportFormat` never fills them from your own page.
  - Only the 5 equipped abilities' levels are known for a teammate.
- **Talismans:** your own loadout holds only ids (`talismanIdMap`, slot → id); the modifiers are in
  `state.characterTalismanMap`. The slot comes from the loadout, not from the talisman's own `slotIndex`, which is
  where it is worn right now. Only combat talismans are exported.
- **Cache** (GM storage, shared by both sites): `mwi_party_shared_v1` = `{ [characterId]: { name,
  loadout: { data, at, slotLoadoutId }, profile: { data, at } } }`,
  stored already parsed. A profile the user opens anywhere in the game is cached too. A loadout is only
  cached passively while the party page is showing and the character is in the party: the guild
  trial's View Loadout returns the trial loadout, which is a different one.
- **Which data a member's import uses** (`partyMemberImport`): the plugin's saved loadout of that
  character with the id their party slot names (your own characters, any game tab of this browser, kept
  across refreshes); otherwise the read loadout + profile.
- **Stale loadout:** `slotLoadoutId` is the member's `partySlotMap[*].characterLoadoutID` when the
  loadout was read. If the slot names a different id now, they changed their party loadout: Read
  loadout shows ⚠ and the member is not complete.
- **Party snapshot:** `mwi_party_snapshot_v1` = `{ selfId, members: [{ characterID,
  characterLoadoutID, name }], actionHrid, difficultyTier, at }`, in party order, written on the game
  page whenever it changes. Leaving the party keeps the last one.
- **Sim page:** a yellow banner (`#mwi-party-banner`) at the top of the main page, above the player tabs (in
  `#mwi-top-bars`, which the plugin puts before `#topBar`; page top if missing), because it loads the whole team. The
  first bar leaves 23rem free on the right for the page's fixed corner buttons. It lists every member with
  loaded / no loadout / no profile / loadout changed, and **Load party (ready/total)** fills the sim's
  players 1–5 in party order through one bulk import; incomplete members are skipped with a toast.
  No member's set carries `simulationTime` (the page's duration stays). A regular zone is written into
  every member's set as `zone`; a dungeon is not (a player's `zone` goes into the zone list on every tab
  switch, and a dungeon hrid there blanks it). After the import: a dungeon turns **Sim Dungeon**
  (`#simDungeonToggle`) on, through its own change event, which also ticks all five players, and picks
  it in `#selectDungeon`; a regular zone turns it off and picks the zone. The tier is set after the
  mode, since dungeon mode disables T3+. A zone in neither list changes nothing. Last, exactly the
  players it filled are ticked (`.player-checkbox`): switching the mode ticks or clears all five.
  It always shows while there is a party snapshot; there is no close button.
- **Duration:** the plugin's fallback `simulationTime` for its own loadouts is 100 (the game has none),
  matching the sim page's default.
- **Group export / share** (sim page, `src/main.js`): the group JSON carries `zone` and `difficultyTier`
  beside the player slots `"1"`..`"5"`, plus `players`, the ticked player slots (e.g. `[1,2,3,4]`);
  with Sim Dungeon on, `zone` is the dungeon. Export and the share link build the same text
  (`groupExportText`), import and opening a share link apply it the same way (`takeGroupExport`): a
  dungeon turns Sim Dungeon on and picks it; a zone turns it off, picks it and is written into every
  player's set (a player's own `zone` is applied whenever their tab opens); then the tier, then the
  player selection (an export without `players` selects the slots it holds).
  `playerDataMap` itself only holds the player slots; exports without the two keys still load.
- **Separate from slot bindings.** Load party only fills the sim's import inputs and clicks Import; it
  never reads or writes the plugin panel's slot bindings.

## Planet loadouts (game party page check)

- **Manage:** the "Planet loadouts" button in the plugin panel (game and sim page), or "Set up" in the check bar
  (opens at the party's planet and tier, filled in with the loadouts selected in the party; nothing is stored until
  Save), opens one window: a form to add or edit a config (planet, tier, then a
  loadout per ironcow character this browser has read) and the list of saved configs. Picking a planet and tier
  that already has a config loads it. "All tiers" counts for every tier without its own config, per character.
  Dungeons are not included. The loadout lists leave out names with a block word from the settings, as the panel
  does; one that is already configured or selected in the party stays listed, so saving can't drop it.
- **Stored** in `mwi_planet_loadouts_v1` = `{ [actionHrid]: { [tier | "all"]: { [characterId]: loadoutId } } }`. By id,
  so renaming a loadout keeps the choice; a deleted one shows as gone.
- **Check:** a bar (`#mwi-planet-check`) above the party cards compares each of those characters in the party with
  the loadout in their party slot, for the party's planet and tier. Red: wrong, none selected, gone, or not
  configured. Green: all match. No bar in a dungeon or without such a character in the party. It only warns; it
  never changes a loadout. The DOM is left alone while the result is the same, because a DOM change triggers the
  next tick.
- **Sim page:** a bar (`#mwi-planet-presets`) under the party banner has tier buttons for each configured planet: all
  six with an "All tiers" config, else only the configured tiers. One click fills players 1-3 with the configured
  loadouts, through the same import as Load party, and sets the planet and tier. Both turn off the batch modes under
  "More" (all zones, labyrinths), which would win over the zone; set `checked` and fire `change`, because the page
  blocks a click that would leave none of them on. Only the plugin's saved loadouts are used (`ownOnly`); a character without one is skipped with a toast.
- Planet names are written in the script (`PLANETS`), as the game page offers no list: add new planets there.
