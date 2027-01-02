// The Simulation Settings dialog: the switch for what to simulate (only the rows of that mode show), the text of
// its start button, and one-click buttons for zones, dungeons, difficulty, duration and "select all players". Zones and dungeons come from the game data, so new ones get a button on
// their own; a zone without a short label in the locale files shows its full name instead.
// The buttons that match what will be simulated are filled in.

import actionDetailMap from "./combatsimulator/data/actionDetailMap.json";

const DUNGEON_CATEGORY = "/action_categories/combat/dungeons";
const DURATION_PRESETS = [12, 24, 50, 100];
const MAX_HOURS = 2500;

const relabelers = [];
const highlighters = [];

function combatActions() {
    return Object.values(actionDetailMap)
        .filter((action) => action.type === "/action_types/combat")
        .sort((a, b) => a.sortIndex - b.sortIndex);
}

// A whole-planet zone is the action named after its own category (/actions/combat/smelly_planet).
function planetZones() {
    return combatActions().filter((action) =>
        action.category !== DUNGEON_CATEGORY && action.category.split("/").pop() === action.hrid.split("/").pop());
}

function dungeons() {
    return combatActions().filter((action) => action.category === DUNGEON_CATEGORY);
}

function fullName(action) {
    return i18next.t("actionNames." + action.hrid, { defaultValue: action.name });
}

function makeButton(onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-outline-primary";
    button.addEventListener("click", onClick);
    return button;
}

function makeRow() {
    const row = document.createElement("div");
    row.className = "d-flex flex-wrap gap-1 mt-1";
    return row;
}

function setChecked(checkbox, checked) {
    if (checkbox && checkbox.checked !== checked) {
        checkbox.checked = checked;
        checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    }
}

function setValue(element, value) {
    element.value = value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
}

// Rarely used, so together under "More".
const MORE_TOGGLES = ["simAllZoneToggle", "simAllSoloToggle", "simLabyrinthToggle", "simAllLabyrinthsToggle"];
const MODES = ["zone", "dungeon", "more"];

function isChecked(id) {
    return document.getElementById(id).checked;
}

function highlightWhen(button, isSelected) {
    highlighters.push(() => {
        const selected = isSelected();
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
    });
}

function highlight() {
    highlighters.forEach((fn) => fn());
    labelStartButton();
}

// The page's own toggles hold the mode. Those under "More" win over a dungeon, as in startSimulation (main.js).
function currentMode() {
    if (MORE_TOGGLES.some(isChecked)) return "more";
    return isChecked("simDungeonToggle") ? "dungeon" : "zone";
}

// Who was ticked before the switch went to a dungeon; null if it was not the switch.
let playersBeforeDungeon = null;

// The page ticks all five players for a dungeon and none when leaving one. Coming back, tick who was ticked before.
function setDungeon(on) {
    const toggle = document.getElementById("simDungeonToggle");
    if (toggle.checked === on) return;
    const ticked = [...document.querySelectorAll(".player-checkbox:checked")].map((box) => box.id);
    setChecked(toggle, on);
    if (on) {
        playersBeforeDungeon = ticked;
        return;
    }
    for (const id of playersBeforeDungeon ?? ticked) {
        const box = document.getElementById(id);
        setChecked(box, box.parentElement.style.display !== "none");
    }
}

function setMode(mode) {
    if (mode === currentMode()) return;
    for (const id of MORE_TOGGLES) {
        setChecked(document.getElementById(id), mode === "more" && id === "simAllZoneToggle");
    }
    setDungeon(mode === "dungeon");
}

function initModeSwitch() {
    const group = document.getElementById("simModeSwitch");
    for (const mode of MODES) {
        const button = makeButton(() => setMode(mode));
        button.classList.remove("btn-sm");
        relabelers.push(() => { button.textContent = i18next.t("common:quickSelect.mode." + mode); });
        highlightWhen(button, () => currentMode() === mode);
        group.appendChild(button);
    }
    highlighters.push(() => {
        const shown = [currentMode(), isChecked("simLabyrinthToggle") && "labyrinth"];
        for (const row of document.querySelectorAll("#startSimulationModal [data-mode]")) {
            row.hidden = !row.dataset.mode.split(" ").some((mode) => shown.includes(mode));
        }
        document.getElementById("labyrinthUpgradesPlayer").textContent =
            document.querySelector("#playerTab .nav-link.active").textContent.trim();
        // A disabled input is never invalid: a bad value in a hidden row must not block the start.
        document.getElementById("inputRoomLevel").disabled = !isChecked("simLabyrinthToggle");
    });

    // All zones and all solos can run together, the others only alone. One always stays on.
    const together = MORE_TOGGLES.slice(0, 2);
    for (const id of MORE_TOGGLES) {
        document.getElementById(id).addEventListener("click", (event) => {
            if (!MORE_TOGGLES.some(isChecked)) {
                event.preventDefault();
            } else if (isChecked(id)) {
                MORE_TOGGLES.filter((other) => other !== id && !(together.includes(id) && together.includes(other)))
                    .forEach((other) => setChecked(document.getElementById(other), false));
            }
        });
    }
}

// The start button says what it will run.
function labelStartButton() {
    const value = (id) => document.getElementById(id).value;
    const mode = currentMode();
    const what = isChecked("simLabyrinthToggle") ? `${i18next.t("monsterNames." + value("selectLabyrinth"))} ${value("inputRoomLevel")}`
        : mode === "more" ? MORE_TOGGLES.filter(isChecked).map((id) => i18next.t("common:quickSelect.batch." + id)).join(" + ")
        : `${fullName(actionDetailMap[value(mode === "dungeon" ? "selectDungeon" : "selectZone")] ?? {})} T${value("selectDifficulty")}`;
    document.getElementById("buttonStartSimulation").textContent =
        i18next.t("common:quickSelect.start", { what, hours: value("inputSimulationTime"), interpolation: { escapeValue: false } });
}

function initZoneButtons() {
    const zoneSelect = document.getElementById("selectZone");
    const row = makeRow();
    for (const zone of planetZones()) {
        const slug = zone.hrid.split("/").pop();
        const button = makeButton(() => setValue(zoneSelect, zone.hrid));
        relabelers.push(() => {
            button.textContent = i18next.t("common:quickSelect.zoneShort." + slug, { defaultValue: fullName(zone) });
            button.title = fullName(zone);
        });
        highlightWhen(button, () => zoneSelect.value === zone.hrid);
        row.appendChild(button);
    }
    zoneSelect.insertAdjacentElement("afterend", row);
}

function initDungeonButtons() {
    const dungeonSelect = document.getElementById("selectDungeon");
    const row = makeRow();
    dungeons().forEach((dungeon, index) => {
        const button = makeButton(() => setValue(dungeonSelect, dungeon.hrid));
        button.textContent = "D" + (index + 1);
        relabelers.push(() => { button.title = fullName(dungeon); });
        highlightWhen(button, () => dungeonSelect.value === dungeon.hrid);
        row.appendChild(button);
    });
    dungeonSelect.insertAdjacentElement("afterend", row);
}

function initDifficultyButtons() {
    const difficultySelect = document.getElementById("selectDifficulty");
    const row = makeRow();
    const buttons = Array.from(difficultySelect.options, (option) => {
        const button = makeButton(() => setValue(difficultySelect, option.value));
        button.textContent = option.textContent.trim();
        highlightWhen(button, () => difficultySelect.value === option.value);
        row.appendChild(button);
        return button;
    });
    difficultySelect.insertAdjacentElement("afterend", row);

    // A dungeon has no T3+: the page disables those options.
    highlighters.push(() => buttons.forEach((button, i) => { button.hidden = difficultySelect.options[i].disabled; }));
}

function initDurationButtons() {
    const input = document.getElementById("inputSimulationTime");
    const row = makeRow();
    const setHours = (hours) => setValue(input, Math.max(1, Math.min(MAX_HOURS, Math.round(hours))));

    const double = makeButton(() => setHours((Number(input.value) || 0) * 2));
    double.textContent = "×2";
    relabelers.push(() => { double.title = i18next.t("common:quickSelect.doubleDuration"); });
    row.appendChild(double);

    for (const hours of DURATION_PRESETS) {
        const button = makeButton(() => setHours(hours));
        button.textContent = String(hours);
        highlightWhen(button, () => Number(input.value) === hours);
        row.appendChild(button);
    }
    input.closest(".input-group").insertAdjacentElement("afterend", row);
}

function initSelectAllPlayers() {
    const heading = document.querySelector("#playerCheckBox h6");
    const button = makeButton(() => {
        for (const checkbox of document.querySelectorAll("#playerCheckBox .player-checkbox")) {
            const row = checkbox.closest(".form-check");
            if (row && getComputedStyle(row).display !== "none") {
                setChecked(checkbox, true);
            }
        }
    });
    button.classList.add("py-0", "text-nowrap");
    relabelers.push(() => { button.textContent = i18next.t("common:quickSelect.selectAllPlayers", { defaultValue: "Select all" }); });
    // Beside the heading, not inside it: translating the heading rewrites its whole text.
    const wrapper = document.createElement("div");
    wrapper.className = "d-flex align-items-center gap-2 mb-2";
    heading.replaceWith(wrapper);
    heading.classList.add("mb-0");
    wrapper.append(heading, button);
}

function relabel() {
    relabelers.forEach((fn) => fn());
    highlight();
}

export function initQuickSelect() {
    initModeSwitch();
    initZoneButtons();
    initDungeonButtons();
    initDifficultyButtons();
    initDurationButtons();
    initSelectAllPlayers();
    relabel();
    // Imports and saved sims set the fields without events, so also refresh whenever the dialog opens.
    // setTimeout: the page's own handlers may still change other fields.
    const modal = document.getElementById("startSimulationModal");
    for (const event of ["show.bs.modal", "change", "input"]) {
        modal.addEventListener(event, () => setTimeout(highlight));
    }
    modal.addEventListener("show.bs.modal", () => { playersBeforeDungeon = null; });
    // Translations load after this runs, and the language can be switched later.
    for (const event of ["initialized", "loaded", "languageChanged"]) {
        i18next.on(event, relabel);
    }
}
