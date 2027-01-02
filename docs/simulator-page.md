# Main simulator page — reference

Layout rules for `index.html` / `src/main.js`.

- **Panels:** the page is grey and every section is a `.panel` on it, placed by `.page-grid` (setup, talismans and
  stats, results) and `.setup-grid`. A new section gets its own panel. A panel's padding equals a Bootstrap
  column's, so `.row`s inside line up; don't wrap its content in another column.

- **Combat Stats** (`src/combatStatsPanel.js`): the rows stay in `index.html` with their
  `combatStat_*` ids and `main.js` fills them; the module moves them into four groups and hides rows
  that say nothing about the build. Hidden: a stat at its empty value (0; threat at its base 100), the
  accuracy/damage of a combat style used by neither the weapon nor an equipped damage ability, defensive
  damage without gear for it. Critical rate and damage always show, even at 0. "Show all" (`localStorage` `combatStatsShowAll`) shows every row. **A new
  stat row must also be listed in `GROUPS`**, or it stays outside the groups and is never hidden.
- **Decimals:** Combat Stats shows at most 2, as the game does. Display only: the kernel gets the inputs, not
  these numbers, and calculates unrounded.
- **Regen per tick** under the HP and MP regen rates (always its own line, so rows keep their height) counts the equipped drinks, like the Recovery Stats dialog; the
  rates, like the rest of Combat Stats, don't. The full breakdown stays in the dialog: inline it is too long.
- **Level hints** (`#levelHint_stamina`, `#levelHint_intelligence`): one short line with the levels to the next point
  per regen tick; XP in the tooltip. Keep it to one line and these two skills: the column is narrow, and the DPS
  gain of Attack and the main skill belongs side by side in the Level Plan.
- **Overall Resistance** = (armor + average of water, nature and fire resistance) / 2, as the kernel's
  `overall_resistance`.
- **Level Plan** (`src/levelPlan.js`, `#levelPlanModal`): for the player on screen, the next 10 levels with the most
  party DPS per XP, and how far Stamina and Intelligence are from one more point per regen tick. It **never runs a
  simulation**: gains are estimated from the stats (a simulation's noise is larger than one level). Fight, party, DPS
  shares and XP/h come from the result on screen; without one, from the simulation dialog, with XP/h typed in.
  Ranked by the party's DPS because Attack, Melee, Ranged and Magic also scale the aura a player casts; under the party gain
  a small line splits it into the player's own part and what teammates get from the aura. Drinks,
  auras, Mayhem and Pierce count; other buffs cast during the fight and Fury stacks don't. Hours share the XP out as
  the kernel does (30% weapon's primary skill, 70% charm), with an expert +3 charm of the trained skill. XP counts
  from the start of a level: an export has no partial XP. `levelExperienceTable.json` comes from the game data like the other data files.
- **Results summary** (`src/resultSummary.js`): the shown player's headline numbers. All per hour, while the
  drop list and No RNG Profit below it are for the whole run. Key fragments and profit are left out when
  there are no drops (dungeons). A dungeon shows the average run time in minutes (time per completed run, so
  failed runs count as lost time; "—" without a completed run) and the runs completed / failed with the simulated
  hours, here and on the team page.
- **Party table** (`#resultTeam`, `renderTeamTable`): one row per simulated player with DPS, share of the
  party's DPS, deaths/h and time out of mana, colored by the same limits as the tiles. The shown player is
  highlighted; clicking a row opens that player's tab. Hidden for a solo run. Names come from the tabs.
- **Per-monster damage** panels (done, then taken) sit in one `<details id="damageByMonster">`, closed by
  default and hidden until there is a result. It keeps its open state across runs and player tabs.
- **Warnings:** out of mana (orange, red from 10% of the run) and the level gap penalty get their own line;
  deaths color their tile (orange, red from 1/h).
- **No prices, no profit:** until prices are loaded every item counts as -1, so profit shows "—".
  The profit tile has the Get Prices button and, once prices are loaded, a switch for the drop price (左卖 = ask, the
  default; 右填 = bid). Consumables always count at the ask price. There are no other price controls: the all-zones
  table loads the prices by itself, and the Price Settings box and Edit Prices dialog were removed as not needed.
- **Patch notes** (`patchNote.json`, Chinese only, newest date first): add an entry with every release users can see.
- **Button places:** each button sits by what it acts on. Top bar after the player tabs: Import/Export, Equipment
  Sets, Share. Top right corner: patch notes, dark mode, language, plugin (least used furthest from the corner). Under the skill levels: Level Plan. Top of Combat Stats: Recovery Stats (the
  shown player). Results header: All Zones Data, Wipe Events (dungeon results
  only; greyed out as "No Wipes" without a wipe), Save.
- **Buttons:** Start Simulation is the only solid blue button outside the dialogs; the rest are
  `btn-outline-secondary`. Start, Stop and the progress bar rest under the abilities,
  beside the drinks, and float over the left column (`#simControls`, sticky) until that place is on screen, so they are in reach at any scroll position. During a run Stop replaces Start. They sit at the bottom of the window,
  not at the top: the start dialog opens in the middle, a long mouse trip from the top (tried and reverted).
- **Start dialog** (`src/quickSelect.js`): a switch picks what to simulate, and only the rows of that mode show
  (`data-mode`): Zone, Dungeon, or More for the rarely used all-zones, all-solos and labyrinth runs. The page's own
  toggles hold the mode, since imports, saved sims and the loadout plugin set them, so keep `#simDungeonToggle`,
  `#selectZone`, `#selectDungeon`, `#selectDifficulty`. Labyrinth upgrades live here too, as they only count in a
  labyrinth. The start button names what will run. A hidden required input must be disabled: an invalid value in it
  would block the start silently.
- **Combat scrolls** in Select Players: the tick beside the heading sets every listed player, half ticked while only
  some have them.
- **Progress bar:** opening the start dialog empties it, and so does starting a run. A single run shows the elapsed
  time on an empty bar until it is done; only runs that report progress (all zones) fill gradually.
- **Saved sims** (`src/savedSims.js`, "Saved sims" region of `main.js`): Save keeps the shown result with the
  setup it was **started** with (`captureSimSetup`: group export, tab names, duration, moo pass, community
  buffs, scrolls), so later edits never mix in. Load restores both without re-running. Stored in IndexedDB
  `mwiSavedSims`, this browser only; the list reads only the summaries (zone, tier, EPH, players, time).
  The list is grouped by planet (the zone's action category), then one group per dungeon, planets in the
  game's order; within a group, highest tier first, then newest first.
  The list is a collapsible sidebar on the left (`#savedSimsSidebar`), not a dialog; open or closed is kept in
  localStorage `savedSimsOpen`, and the sim on screen is outlined. Below 1200px it covers the page and starts closed.
  Dungeons show the average run time in place of EPH; saves from before that get it from their stored result the
  first time the list is drawn. Labyrinth and all-zones runs can't be saved. A new sim setting
  belongs in `captureSimSetup` and `applySimSetup`. A save stands on its own: it doesn't need the loadout
  plugin or anything else in the browser.
- **Shrine and labyrinth levels come only from the set** (import, share link, saved sim) or from typing them in.
  What a set leaves out is 0. They used to be remembered per character name in localStorage; that is gone.
  The ability book (levels of abilities not equipped) still is, under `characterLevelledBonuses`.
- **Importing fewer than five players** leaves the other slots blank, not missing (`takeGroupExport`).
- **Share links** (`src/shareLink.js`): `?dpaste=<key>`, with the group export deflated and stored on dpaste.com
  for 365 days. A key is used only after its text reads back. When dpaste.com fails, creating the
  link fails with a message: **don't fall back to putting the group in the URL**, such links are too long to
  send as a message. **Never test against the real dpaste.com**: it blocks an IP address for 30 days after a
  few automated uploads. Stub it in the page.
- **Team page** (`src/teamPage.js`): what the Share button opens, with Copy Link, Copy Image and Download Image on
  top. The link is made only when Copy Link is clicked, once per group. A full-screen view, players left
  to right, then zone, tier and the results. It shows the current group; results are added only when the shown
  sim ran with exactly this group, zone and tier (`comparableGroup`), so a screenshot never mixes two setups.
  Every player has the same rows, one per slot, so sections line up; a slot someone lacks shows "—". An
  equipment slot nobody uses has no row.
- **Team page picture** (`src/elementImage.js`): Copy Image and Download Image draw `#teamPage` as a PNG in the
  browser. The picture is an SVG that can't load anything, so CSS and icons are copied into it; an `<img>` or a
  web font on the team page would need the same. It is written with 256 colors
  (`src/palettePng.js`), about a third of the size of the browser's own PNG and no visible difference. There is no
  upload on purpose: hosts need a key or refuse other sites, and a userscript that uploaded to tupian.li timed
  out and was removed.
- **Older share links must keep loading**: `?textdb=<key>` (textdb.online, plain export; it stopped storing new
  texts while still answering "saved") and `#team=<data>` (the group in the link, read by `src/compactGroup.js`).
- **Share link loading** (`#shareLoading`): the overlay is inline in `index.html`, with its own en/zh texts,
  because most of the wait is downloading `bundle.js` and the translations. `applySharedGroupFromUrl` removes it,
  whether loading worked or not; if `bundle.js` itself fails, the inline script says so.
- **Translations arrive after the first render.** Until `i18next.isInitialized`, `t()` returns the bare key, so
  `updateContent` does nothing before then and `js/i18nInit.js` translates the page once they are in. Await
  `translationsReady()` before showing a translated message during page load.
- **Texts** (all pages): `js/i18n.js` holds every text of the game in both languages and is **not served**. The
  build (`build/i18nTextsPlugin.js`) cuts out the ones the pages use into `locales/<lng>/game.json`: it keeps
  each text whose key starts with a string found in the sources, so write keys as literals (`"itemNames." + hrid`),
  never with the group name in a variable. A used text in only one language fails the build. The site's own
  texts are in `locales/<lng>/common.json`; add those to both languages by hand, since Chinese has no English
  fallback (it would download both). `js/i18nInit.js` loads one language and fetches the other on switching.
- **Userscripts read this page.** ICTime needs `#noRngDrops`, the `common:dropDetails` heading and the zh
  section titles; the loadout plugin puts its party banner after the row holding `#darkModeToggle`
  (a hidden checkbox between the player tabs and the panels, so the banner is at the top; the button at the top right clicks it). Moving it moves the banner.
