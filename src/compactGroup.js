// Reads the compact group form in #team= links. The page made such links for a short while, before it stored
// groups on dpaste.com (shareLink.js). It no longer makes them, but the ones already sent must keep loading.
//
// unpackGroup turns the compact JSON into an ordinary export, so a link goes through the same import as any
// other group. Names are short codes hashed from the game's own names; a name without a code of its own is
// written in full. A player is either in the packed layout or, when that couldn't hold it, plain JSON.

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

// #endregion

// #region One player

// `shared` holds what players have in common: the names in each level map, and the triggers.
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

// Returns { text, unknown }: the ordinary group export, and how many of its names this version of the game
// data doesn't know.
export function unpackGroup(text) {
    const data = JSON.parse(text);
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
