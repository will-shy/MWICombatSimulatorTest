// The team page: a full-screen view made for screenshots. One column per player with combat levels, equipment,
// food, drinks and abilities, then the zone and, when the shown result belongs to this setup, its numbers.
// Texts are data-i18n keys; the caller translates the page after rendering.

import abilityDetailMap from "./combatsimulator/data/abilityDetailMap.json";
import actionDetailMap from "./combatsimulator/data/actionDetailMap.json";
import itemDetailMap from "./combatsimulator/data/itemDetailMap.json";
import talismanModifierDetailMap from "./combatsimulator/data/talismanModifierDetailMap.json";
import {
    damageOf, deathLevelOf, deathsPerHour, decimals, dungeonRuns, experienceOf, manaLevelOf, outOfManaShare, whole,
} from "./resultSummary.js";

const ONE_SECOND = 1e9;
const ONE_HOUR = 3600 * ONE_SECOND;
const COMBAT = "/action_types/combat";
const SKILLS = ["stamina", "intelligence", "attack", "defense", "melee", "ranged", "magic"];
// One row each. A two-handed weapon shares the main hand's row.
const EQUIPMENT_ROWS = [
    ["two_hand", "main_hand"], ["off_hand"], ["head"], ["body"], ["legs"], ["hands"], ["feet"], ["back"], ["belt"],
    ["pouch"], ["neck"], ["earrings"], ["ring"], ["charm"], ["trinket"],
];
const CONSUMABLE_SLOTS = 3;
const ABILITY_SLOTS = 5;

function element(tag, className = "", ...children) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.append(...children);
    return el;
}

function translated(key, fallback = "", tag = "span", className = "") {
    const el = element(tag, className, fallback);
    el.setAttribute("data-i18n", key);
    return el;
}

// Symbol ids in the sprites are the game's names without their folder.
function icon(sprite, hrid) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `${sprite}#${hrid.split("/").pop()}`);
    svg.setAttribute("aria-hidden", "true");
    svg.append(use);
    return svg;
}

const line = (svg, name, value = "") => element("div", "team-line", svg, name, element("b", "", value));

function itemLine(hrid, enhancementLevel) {
    const name = translated("itemNames." + hrid, itemDetailMap[hrid]?.name ?? hrid);
    return line(icon("items_sprite.svg", hrid), name, enhancementLevel > 0 ? "+" + enhancementLevel : "");
}

function abilityLine({ abilityHrid, level }) {
    const name = translated("abilityNames." + abilityHrid, abilityDetailMap[abilityHrid]?.name ?? abilityHrid);
    return line(icon("abilities_sprite.svg", abilityHrid), name, "Lv " + level);
}

const emptyLine = () => element("div", "team-line team-empty", "—");

// The lines of one section, one list per player. Every list gets `count` lines, so the same slot is on the same
// row for everyone and an empty slot shows as a dash. A section nobody uses is left out.
function section(titleKey, title, count, lists) {
    if (!lists.some((list) => list.some(Boolean))) return [];
    return [
        lists.map(() => translated(titleKey, title, "h6")),
        ...Array.from({ length: count }, (_, i) => lists.map((list) => list[i] || emptyLine())),
    ];
}

function equipmentLines(set, rows) {
    const worn = new Map((set.player.equipment ?? []).filter((slot) => slot.itemHrid)
        .map((slot) => [slot.itemLocationHrid.split("/").pop(), slot]));
    return rows.map((types) => {
        const slot = types.map((type) => worn.get(type)).find(Boolean);
        if (slot) return itemLine(slot.itemHrid, slot.enhancementLevel);
        // Not missing: both hands are on the weapon.
        return types[0] === "off_hand" && worn.has("two_hand") ? element("div", "team-line") : null;
    });
}

const consumableLines = (slots) => (slots?.[COMBAT] ?? []).map((slot) => slot?.itemHrid && itemLine(slot.itemHrid));

function abilityLines(set) {
    const slots = Object.values(set.abilities ?? {});
    // Old exports have only the four normal slots, without the special one that comes first.
    if (slots.length === ABILITY_SLOTS - 1) slots.unshift(null);
    return slots.map((slot) => slot?.abilityHrid && abilityLine(slot));
}

function talismanLines(set, modifierKey) {
    return (set.slottedTalismans ?? []).flatMap((talisman) => talisman.modifiers ?? [])
        .map(({ hrid, grade }) => {
            // A set holds only the hrid and grade. The name's key comes from the game data.
            const modifier = talismanModifierDetailMap[hrid];
            const key = modifier && modifierKey(modifier);
            const name = modifier?.name ?? hrid;
            return line("", key ? translated(key, name) : element("span", "", name), "G" + grade);
        });
}

function levels(set) {
    return element("div", "team-levels", ...SKILLS.map((skill) => element("div", "",
        translated("skillNames./skills/" + skill, skill), element("b", "", String(set.player[skill + "Level"] ?? 1)))));
}

// Built row by row, each with one cell per player, then handed out to the columns. The columns share the rows
// of the grid around them (subgrid), so they stay level.
function playerColumns(players, talismanModifierKey) {
    const sets = players.map((player) => player.set);
    const isWorn = (types) => sets.some((set) =>
        set.player.equipment?.some((slot) => slot.itemHrid && types.includes(slot.itemLocationHrid.split("/").pop())));
    const equipmentRows = EQUIPMENT_ROWS.filter(isWorn);
    const talismans = sets.map((set) => talismanLines(set, talismanModifierKey));
    const rows = [
        players.map(({ name }) => element("h5", "", name)),
        sets.map(levels),
        ...section("common:teamPage.equipment", "Equipment", equipmentRows.length, sets.map((set) => equipmentLines(set, equipmentRows))),
        ...section("characterManagement.talismans", "Talismans", Math.max(...talismans.map((list) => list.length)), talismans),
        ...section("consumableSlot.food", "Food", CONSUMABLE_SLOTS, sets.map((set) => consumableLines(set.food))),
        ...section("consumableSlot.drink", "Drinks", CONSUMABLE_SLOTS, sets.map((set) => consumableLines(set.drinks))),
        ...section("characterManagement.abilities", "Abilities", ABILITY_SLOTS, sets.map(abilityLines)),
    ];
    return players.map((_, i) => {
        const column = element("article", "team-player", ...rows.map((row) => row[i]));
        column.style.gridRow = `span ${rows.length}`;
        return column;
    });
}

function resultTable(players, simResult) {
    const seconds = simResult.simulatedTime / ONE_SECOND;
    const hours = simResult.simulatedTime / ONE_HOUR;
    const rows = players.map(({ slot, name }) => {
        const key = "player" + slot;
        return {
            name,
            dps: damageOf(simResult, key) / seconds,
            deaths: deathsPerHour(simResult, key),
            outOfMana: outOfManaShare(simResult, key),
            xp: experienceOf(simResult, key) / hours,
        };
    });
    const sum = (field) => rows.reduce((total, row) => total + row[field], 0);
    const teamDps = sum("dps");

    const table = element("table", "team-result");
    const head = table.createTHead().insertRow();
    for (const [key, text] of [["team", "Party"], ["dps", "DPS"], ["dpsShare", "DPS share"], ["deaths", "Deaths/h"],
        ["outOfManaShort", "Out of mana"], ["xp", "XP/h"]]) {
        head.append(translated("common:resultSummary." + key, text, "th"));
    }
    const body = table.createTBody();
    for (const row of rows) {
        const tr = body.insertRow();
        const cell = (text, level = "") => tr.append(element("td", level, text));
        cell(row.name);
        cell(decimals(row.dps, 1));
        cell(teamDps > 0 ? Math.round(100 * row.dps / teamDps) + "%" : "-");
        cell(decimals(row.deaths, 2), deathLevelOf(row.deaths));
        cell((row.outOfMana * 100).toFixed(1) + "%", manaLevelOf(row.outOfMana));
        cell(whole(row.xp));
    }
    if (rows.length > 1) {
        table.createTFoot().insertRow().append(translated("common:teamPage.total", "Total", "td"),
            element("td", "", decimals(teamDps, 1)), element("td"), element("td", "", decimals(sum("deaths"), 2)),
            element("td"), element("td", "", whole(sum("xp"))));
    }
    return table;
}

// What was switched on for the run, since it changes the numbers.
function runDetails({ setup, simResult }, players) {
    const details = [element("span", "", decimals(simResult.simulatedTime / ONE_HOUR, 1) + "h")];
    const scrolls = players.filter(({ slot }) => setup.scrolls.includes(slot)).map(({ name }) => name);
    if (scrolls.length > 0) {
        details.push(element("span", "", translated("personalBuffs.combatScrolls", "Combat scrolls"), ": ", scrolls.join(", ")));
    }
    if (setup.mooPass) details.push(translated("cowbellStorePanel.mooPass", "Moo Pass"));
    for (const [name, key, text] of [["comExp", "experience", "Experience"], ["comDrop", "combat_drop_quantity", "Combat Drop Quantity"]]) {
        if (setup.buffs[name].on) {
            details.push(element("span", "", translated("communityBuffTypeNames./community_buff_types/" + key, text), " Lv " + setup.buffs[name].value));
        }
    }
    return element("div", "team-details", ...details);
}

// `players` is [{ slot, name, set }]; `result` is { setup, simResult, encounters } or null when the shown
// result, if any, isn't from this setup.
export function renderTeamPage(container, { zoneHrid, tier, players, result, talismanModifierKey }) {
    const summary = element("div", "team-summary", element("h5", "",
        translated("actionNames." + zoneHrid, actionDetailMap[zoneHrid]?.name ?? zoneHrid), " T" + tier));
    if (result) {
        const headline = element("div", "team-eph",
            element("span", "", element("b", "", result.encounters.value), " ", translated(result.encounters.labelKey)));
        if (result.simResult.isDungeon) {
            const runs = dungeonRuns(result.simResult);
            headline.append(element("span", "", element("b", "", runs.value), " ", translated(runs.labelKey), " " + runs.hours));
        }
        summary.append(
            headline,
            runDetails(result, players), resultTable(players, result.simResult));
    }
    container.replaceChildren(
        element("div", "team-players", ...playerColumns(players, talismanModifierKey)), summary);
}
