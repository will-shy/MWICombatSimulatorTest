// Compact form of a group export, for share links that carry the group themselves (shareLink.js).
//
// packGroup turns the export text into a small JSON text and unpackGroup turns that back into an ordinary
// export, so a link goes through the same import as any other group, old formats included. Left out on
// purpose: blank players, the levels of abilities that aren't equipped, triggers of anything not equipped, and
// unfinished achievements. Nothing of that changes a simulation.
//
// Names are written as short codes hashed from the game's own names, so codes don't move when the game adds
// items. A name without a code of its own (removed from the game, or a hash clash) is written in full.
//
// Each player is unpacked again right after packing. If anything differs, as with fields only old or foreign
// exports have, that player is stored as plain JSON instead.

import abilityDetailMap from "./combatsimulator/data/abilityDetailMap.json";
import achievementDetailMap from "./combatsimulator/data/achievementDetailMap.json";
import actionDetailMap from "./combatsimulator/data/actionDetailMap.json";
import combatTriggerComparatorDetailMap from "./combatsimulator/data/combatTriggerComparatorDetailMap.json";
import combatTriggerConditionDetailMap from "./combatsimulator/data/combatTriggerConditionDetailMap.json";
import combatTriggerDependencyDetailMap from "./combatsimulator/data/combatTriggerDependencyDetailMap.json";
import houseRoomDetailMap from "./combatsimulator/data/houseRoomDetailMap.json";
import itemDetailMap from "./combatsimulator/data/itemDetailMap.json";
import labyrinthUpgradeDetailMap from "./combatsimulator/data/labyrinthUpgradeDetailMap.json";
import shrineDetailMap from "./combatsimulator/data/shrineDetailMap.json";

// Links in the wild carry this number. Changing the layout needs a new one, with this one still readable.
const VERSION = 1;
const SLOTS = ["1", "2", "3", "4", "5"];
const COMBAT = "/action_types/combat";
const SKILLS = ["attackLevel", "magicLevel", "meleeLevel", "rangedLevel", "defenseLevel", "staminaLevel", "intelligenceLevel"];
const LEVEL_MAPS = ["houseRooms", "shrines", "labyrinthUpgrades"];
const CODE_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";

// #region Name codes

function hashCode(name, length) {
    let hash = 0x811c9dc5; // FNV-1a
    for (let i = 0; i < name.length; i++) {
        hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193) >>> 0;
    }
    hash = (hash ^ (hash >>> 15)) >>> 0;
    let code = "";
    for (let i = 0; i < length; i++) {
        code += CODE_CHARS[hash & 63];
        hash >>>= 6;
    }
    return code;
}

function codeBook(length, ...maps) {
    const names = new Map();
    for (const name of maps.flatMap((map) => Object.keys(map))) {
        const code = hashCode(name, length);
        names.set(code, names.has(code) && names.get(code) !== name ? null : name);
    }
    return {
        encode(name) {
            const code = hashCode(name, length);
            return names.get(code) === name ? code : name;
        },
        // Returns undefined for a code this version of the game data doesn't know.
        decode: (code) => (code === "" || code.startsWith("/") ? code : names.get(code) ?? undefined),
    };
}

const books = {
    item: codeBook(4, itemDetailMap),
    ability: codeBook(3, abilityDetailMap),
    achievement: codeBook(3, achievementDetailMap),
    zone: codeBook(3, actionDetailMap),
    level: codeBook(3, houseRoomDetailMap, shrineDetailMap, labyrinthUpgradeDetailMap),
    trigger: codeBook(3, combatTriggerDependencyDetailMap, combatTriggerConditionDetailMap, combatTriggerComparatorDetailMap),
};

const bookOf = (hrid) => (hrid.startsWith("/abilities/") ? books.ability : books.item);

// #endregion

// #region Trimming

const isObject = (value) => !!value && typeof value === "object";

function usedTriggers(set) {
    const used = new Set([
        ...Object.values(set.abilities ?? {}).map((slot) => slot?.abilityHrid),
        ...(set.food?.[COMBAT] ?? []).map((slot) => slot?.itemHrid),
        ...(set.drinks?.[COMBAT] ?? []).map((slot) => slot?.itemHrid),
    ]);
    return Object.fromEntries(Object.entries(set.triggerMap).filter(([hrid]) => used.has(hrid)));
}

function trimmed(set, zone) {
    const out = { ...set };
    delete out.abilityLevels;
    if (out.zone === zone) delete out.zone; // The group's zone is the one that counts.
    if (isObject(out.triggerMap)) out.triggerMap = usedTriggers(set);
    if (isObject(out.achievements)) {
        out.achievements = Object.fromEntries(Object.entries(out.achievements).filter(([, done]) => done).map(([hrid]) => [hrid, true]));
    }
    return out;
}

function isBlank(set) {
    const allZero = (levels) => Object.values(levels ?? {}).every((level) => !Number(level));
    const noneOf = (slots, key) => Object.values(slots ?? {}).every((slot) => !slot?.[key]);
    return !set.characterName && !set.guildShrine && !set.slottedTalismans?.length
        && Object.entries(set.player ?? {}).every(([key, value]) => (key === "equipment" ? !value?.length : Number(value) <= 1))
        && noneOf(set.food?.[COMBAT], "itemHrid") && noneOf(set.drinks?.[COMBAT], "itemHrid") && noneOf(set.abilities, "abilityHrid")
        && LEVEL_MAPS.every((key) => allZero(set[key])) && allZero(set.achievements);
}

// #endregion

// #region One player

// `shared` holds what players have in common: the names in each level map, and the triggers.
function packPlayer(set, shared) {
    const pairs = (slots, key, value, book) => slots.flatMap((slot) => [book.encode(slot[key]), value(slot)]);
    const levels = (key) => {
        if (!set[key]) return 0;
        for (const name of Object.keys(set[key])) {
            if (!shared[key].includes(name)) shared[key].push(name);
        }
        return shared[key].map((name) => set[key][name] ?? null);
    };
    const trigger = (t) => {
        const packed = JSON.stringify([t.dependencyHrid, t.conditionHrid, t.comparatorHrid].map(books.trigger.encode).concat(t.value ?? null));
        if (!shared.triggers.includes(packed)) shared.triggers.push(packed);
        return shared.triggers.indexOf(packed);
    };
    // Either the finished achievements or the unfinished ones, whichever is shorter.
    const all = Object.keys(achievementDetailMap);
    const done = Object.keys(set.achievements ?? {});
    const missing = all.filter((hrid) => !set.achievements?.[hrid]);
    const achievements = !set.achievements ? 0
        : missing.length < done.length ? [all.length, ...missing.map(books.achievement.encode)] : [0, ...done.map(books.achievement.encode)];

    const { player, food, drinks, abilities, triggerMap, achievements: _, houseRooms, shrines, labyrinthUpgrades, characterName, ...rest } = set;
    return [
        characterName ?? 0,
        SKILLS.map((skill) => player[skill]),
        pairs(player.equipment, "itemHrid", (slot) => slot.enhancementLevel, books.item),
        food[COMBAT].map((slot) => books.item.encode(slot.itemHrid)),
        drinks[COMBAT].map((slot) => books.item.encode(slot.itemHrid)),
        pairs(abilities, "abilityHrid", (slot) => Number(slot.level), books.ability),
        ...LEVEL_MAPS.map(levels),
        achievements,
        Object.entries(triggerMap).map(([hrid, triggers]) => [bookOf(hrid).encode(hrid), ...triggers.map(trigger)]),
        rest,
    ];
}

// Names the current game data doesn't have are added to `unknown` and left out.
function unpackPlayer(packed, shared, unknown) {
    const [name, skills, equipment, food, drinks, abilities, houseRooms, shrines, labyrinthUpgrades, achievements, triggers, rest] = packed;
    const read = (book, code) => {
        const hrid = book.decode(code);
        if (hrid === undefined) unknown.add(code);
        return hrid;
    };
    const pairs = (list) => Array.from({ length: list.length / 2 }, (_, i) => [list[2 * i], list[2 * i + 1]]);
    const slots = (codes) => ({ [COMBAT]: codes.map((code) => ({ itemHrid: read(books.item, code) ?? "" })) });

    const set = {
        ...rest,
        player: {
            ...Object.fromEntries(SKILLS.map((skill, i) => [skill, skills[i]])),
            equipment: pairs(equipment).flatMap(([code, enhancementLevel]) => {
                const itemHrid = read(books.item, code);
                const type = itemDetailMap[itemHrid]?.equipmentDetail?.type;
                return type ? [{ itemLocationHrid: type.replace("equipment_types", "item_locations"), itemHrid, enhancementLevel }] : [];
            }),
        },
        food: slots(food),
        drinks: slots(drinks),
        abilities: pairs(abilities).map(([code, level]) => ({ abilityHrid: read(books.ability, code) ?? "", level: String(level) })),
        triggerMap: {},
    };
    if (name !== 0) set.characterName = name;

    [houseRooms, shrines, labyrinthUpgrades].forEach((levels, i) => {
        if (levels === 0) return;
        const names = shared[LEVEL_MAPS[i]];
        set[LEVEL_MAPS[i]] = Object.fromEntries(levels.flatMap((level, j) => {
            const hrid = level === null ? undefined : read(books.level, names[j]);
            return hrid === undefined ? [] : [[hrid, level]];
        }));
    });

    if (achievements !== 0) {
        const [total, ...codes] = achievements;
        const listed = codes.map((code) => read(books.achievement, code)).filter(Boolean);
        const all = Object.keys(achievementDetailMap);
        // The game has gained or lost achievements since: which of them are done can't be told.
        if (total && total !== all.length) unknown.add("achievements");
        const done = total ? all.filter((hrid) => !listed.includes(hrid)) : listed;
        set.achievements = Object.fromEntries(done.map((hrid) => [hrid, true]));
    }

    for (const [code, ...indexes] of triggers) {
        const hrid = books.ability.decode(code) ?? books.item.decode(code);
        const list = indexes.map((index) => {
            const [dependency, condition, comparator, value] = JSON.parse(shared.triggers[index]);
            const [dependencyHrid, conditionHrid, comparatorHrid] = [dependency, condition, comparator].map((c) => read(books.trigger, c));
            return { dependencyHrid, conditionHrid, comparatorHrid, ...(value === null ? {} : { value }) };
        });
        // Without one of its conditions a trigger would mean something else: leave it to the default.
        if (hrid && list.every((t) => t.dependencyHrid && t.conditionHrid && t.comparatorHrid)) set.triggerMap[hrid] = list;
    }
    return set;
}

// #endregion

// The same text for equal sets, whatever the order of their keys. Ability levels are text in some exports and
// numbers in others, and the import takes both.
function fingerprint(set) {
    const sorted = (value) => {
        if (Array.isArray(value)) return value.map(sorted);
        if (!isObject(value)) return value;
        return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(key === "level" ? String(value[key]) : value[key])]));
    };
    return JSON.stringify(sorted(set));
}

const newShared = () => ({ houseRooms: [], shrines: [], labyrinthUpgrades: [], triggers: [] });
const copyShared = (shared) => Object.fromEntries(Object.entries(shared).map(([key, list]) => [key, [...list]]));

function tryPack(set, shared) {
    try {
        const next = copyShared(shared);
        const packed = JSON.parse(JSON.stringify(packPlayer(set, next)));
        const unknown = new Set();
        const same = fingerprint(unpackPlayer(packed, next, unknown)) === fingerprint(set);
        return same && unknown.size === 0 ? { packed, next } : null;
    } catch (e) {
        return null; // A shape this format has no place for.
    }
}

export function packGroup(text) {
    const group = JSON.parse(text);
    let shared = newShared();
    const players = SLOTS.map((slot) => {
        if (!group[slot]) return 0;
        const full = JSON.parse(group[slot]);
        if (isBlank(full)) return 0;
        const set = trimmed(full, group.zone);
        const result = tryPack(set, shared);
        if (!result) return set;
        shared = result.next;
        return result.packed;
    });
    return JSON.stringify([
        VERSION,
        typeof group.zone === "string" ? books.zone.encode(group.zone) : 0,
        group.difficultyTier ?? 0,
        group.players ?? 0,
        LEVEL_MAPS.map((key) => shared[key].map(books.level.encode)),
        shared.triggers.map((trigger) => JSON.parse(trigger)),
        players,
    ]);
}

// Returns { text, unknown }: the ordinary group export, and how many of its names this version of the game
// data doesn't know. Text that is an ordinary export already is returned as it is.
export function unpackGroup(text) {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) return { text, unknown: 0 };
    const [version, zone, difficultyTier, selected, levelNames, triggers, players] = data;
    if (version !== VERSION) throw new Error(`Unknown share format ${version}`);

    const unknown = new Set();
    const shared = { ...Object.fromEntries(LEVEL_MAPS.map((key, i) => [key, levelNames[i]])), triggers: triggers.map((t) => JSON.stringify(t)) };
    const group = { difficultyTier };
    const zoneHrid = zone === 0 ? undefined : books.zone.decode(zone);
    if (zoneHrid) group.zone = zoneHrid;
    else if (zone !== 0) unknown.add(zone);
    if (selected !== 0) group.players = selected;
    players.forEach((packed, i) => {
        if (packed === 0) return;
        const set = Array.isArray(packed) ? unpackPlayer(packed, shared, unknown) : packed;
        if (set.zone === undefined && zoneHrid) set.zone = zoneHrid;
        group[SLOTS[i]] = JSON.stringify(set);
    });
    return { text: JSON.stringify(group), unknown: unknown.size };
}
