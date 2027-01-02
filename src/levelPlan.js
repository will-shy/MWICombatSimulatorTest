// Which levels to train next, for the Level Plan dialog:
//  - the next levels that raise the party's DPS, most DPS per XP first. The party's, because
//    Attack, Melee, Ranged and Magic also strengthen the aura that scales with them
//  - how far Stamina and Intelligence are from one more point per regen tick
// XP counts from the start of a level: an export has no partial XP. The XP rate comes from a simulation.
import abilityDetailMap from "./combatsimulator/data/abilityDetailMap.json";
import actionDetailMap from "./combatsimulator/data/actionDetailMap.json";
import combatMonsterDetailMap from "./combatsimulator/data/combatMonsterDetailMap.json";
import combatStyleDetailMap from "./combatsimulator/data/combatStyleDetailMap.json";
import levelExperienceTable from "./combatsimulator/data/levelExperienceTable.json";
import Buff from "./combatsimulator/buff.js";
import { buildPlayer, computeRecoverStats } from "./recoverStats.js";

const MAX_LEVEL = levelExperienceTable.length - 1;

// XP from the start of one level to the start of another, or null past the level cap.
export function xpBetween(fromLevel, toLevel) {
    if (!(fromLevel >= 1) || toLevel > MAX_LEVEL) {
        return null;
    }
    return levelExperienceTable[toLevel] - levelExperienceTable[fromLevel];
}

// 950, 65.5k, 2.13M, 131.7M
export function formatXp(xp) {
    const [value, unit] = xp >= 999_950 ? [xp / 1e6, "M"] : xp >= 1000 ? [xp / 1e3, "k"] : [xp, ""];
    return value.toLocaleString([], { maximumFractionDigits: unit && value < 10 ? 2 : unit ? 1 : 0 }) + unit;
}

// The monsters to hit in a zone, each with how many of it an average boss cycle (or dungeon run)
// has (count) and how many enemies are alive on average while fighting it (enemies): they die one by one.
function zoneTargets({ zoneHrid, difficultyTier = 0, labyrinthHrid, roomLevel }) {
    if (labyrinthHrid) {
        return [{ hrid: labyrinthHrid, tier: 0, roomFactor: (roomLevel > 0 ? roomLevel : 100) / 100, count: 1, enemies: 1 }];
    }

    const targets = [];
    const add = (spawn, count, enemies = 1) => targets.push({
        hrid: spawn.combatMonsterHrid,
        tier: (spawn.difficultyTier ?? 0) + difficultyTier,
        roomFactor: 1,
        count,
        enemies,
    });
    const addRandom = (info, battles) => {
        const spawns = info?.spawns ?? [];
        const rates = spawns.reduce((sum, spawn) => sum + spawn.rate, 0);
        if (!rates) {
            return;
        }
        const strength = spawns.reduce((sum, spawn) => sum + spawn.strength * spawn.rate, 0) / rates;
        const perBattle = Math.max(1, Math.min(info.maxSpawnCount, info.maxTotalStrength / (strength || 1)));
        spawns.forEach((spawn) => add(spawn, battles * perBattle * spawn.rate / rates, (1 + perBattle) / 2));
    };

    const zone = actionDetailMap[zoneHrid]?.combatZoneInfo;
    if (zone?.isDungeon) {
        const { maxWaves, randomSpawnInfoMap, fixedSpawnsMap } = zone.dungeonInfo;
        const starts = Object.keys(randomSpawnInfoMap ?? {}).map(Number).sort((a, b) => a - b);
        starts.forEach((start, i) => addRandom(randomSpawnInfoMap[start], (starts[i + 1] ?? maxWaves) - start));
        Object.values(fixedSpawnsMap ?? {}).flat().forEach((spawn) => add(spawn, 1));
    } else if (zone) {
        addRandom(zone.fightInfo.randomSpawnInfo, zone.fightInfo.battlesPerBoss || 1);
        (zone.fightInfo.bossSpawns ?? []).forEach((spawn) => add(spawn, 1));
    }
    return targets.filter((target) => combatMonsterDetailMap[target.hrid] && target.count > 0);
}

// A monster's HP and evasion at its tier, scaled as the kernel's Monster.updateCombatDetails does.
function targetStats({ hrid, tier, roomFactor }, style) {
    const details = combatMonsterDetailMap[hrid].combatDetails;
    const bonus = 20 * tier;
    const stamina = (1 + 0.5 * tier) * (details.staminaLevel + bonus) * roomFactor;
    const defense = (1 + 0.15 * tier) * (details.defenseLevel + bonus) * roomFactor;
    return {
        hitpoints: 10 * (10 + stamina) + (details.combatStats.maxHitpoints ?? 0),
        evasion: (10 + defense) * (1 + (details.combatStats[style + "Evasion"] ?? 0)),
    };
}

const styleName = (hrid) => hrid.split("/").pop();

function hitChance(details, style, evasion, bonusAccuracy = 0) {
    const accuracy = details[style + "AccuracyRating"] * (1 + bonusAccuracy);
    return accuracy ** 1.4 / (accuracy ** 1.4 + evasion ** 1.4);
}

// How many enemies an auto attack swings at: Mayhem moves on to the next one after a miss, Pierce after a hit.
function swingsPerAttack(stats, hit, enemies) {
    const next = (stats.mayhem ?? 0) * (1 - hit) + (stats.pierce ?? 0) * hit;
    let swings = 0;
    for (let i = 0; i < enemies; i++) {
        swings += next ** i * Math.min(1, enemies - i);
    }
    return swings;
}

// Average damage of one attack before the target's resistance, which a level doesn't change.
function attackDamage(details, style, damageType, evasion, effect, abilityLevel) {
    const stats = details.combatStats;
    const scaled = (key) => effect ? effect[key] + (abilityLevel - 1) * effect[key + "LevelBonus"] : 0;

    const hit = hitChance(details, style, evasion, scaled("bonusAccuracyRatio"));
    const crit = Math.min(1, (style === "ranged" ? 0.3 * hit : 0) + stats.criticalRate);
    const flat = scaled("baseDamageFlat") + scaled("armorDamageRatio") * details.totalArmor;
    const max = (effect ? scaled("baseDamageRatio") : 1) * details[style + "MaxDamage"] + flat;
    const bonus = effect ? stats.abilityDamage : stats.autoAttackDamage;
    const amplify = stats[styleName(damageType) + "Amplify"] ?? 0;
    return (1 + amplify) * hit * ((1 - crit) * (1 + flat + max) / 2 + crit * max * (1 + stats.criticalDamage)) * (1 + bonus);
}

// Damage per second against one target: every ability used as it comes off cooldown, auto attacks in between.
function damagePerSecond(details, abilities, target) {
    const stats = details.combatStats;
    let damage = 0;
    let castShare = 0;
    for (const { hrid, level } of abilities) {
        const ability = abilityDetailMap[hrid];
        if (!ability?.cooldownDuration) {
            continue;
        }
        const cooldown = ability.cooldownDuration / 1e9 * 100 / (100 + stats.abilityHaste);
        castShare += ability.castDuration / 1e9 / (1 + stats.castSpeed) / cooldown;
        for (const effect of ability.abilityEffects) {
            if (effect.effectType === "/ability_effect_types/damage") {
                const style = styleName(effect.combatStyleHrid);
                damage += attackDamage(details, style, effect.damageType, targetStats(target, style).evasion, effect, level) / cooldown;
            }
        }
    }
    const style = styleName(stats.combatStyleHrid);
    const { evasion } = targetStats(target, style);
    const swings = swingsPerAttack(stats, hitChance(details, style, evasion), target.enemies);
    const auto = attackDamage(details, style, stats.damageType, evasion) * swings / (stats.attackInterval / 1e9);
    return damage + auto * Math.max(0, 1 - castShare);
}

// The auras the party casts, each buff as strong as its caster's skill level makes it (kernel: processAbilityBuffEffect).
// Two players with the same aura don't stack.
function auraBuffs(party) {
    const buffs = {};
    for (const { player, abilities } of party) {
        for (const { hrid, level } of abilities) {
            const ability = abilityDetailMap[hrid];
            const effects = ability?.isSpecialAbility ? ability.abilityEffects : [];
            for (const raw of effects.filter((effect) => effect.targetType === "allAllies").flatMap((effect) => effect.buffs ?? [])) {
                if (!raw.multiplierForSkillHrid) {
                    continue;
                }
                const buff = new Buff(raw, level);
                const factor = 1 + player.combatDetails[styleName(raw.multiplierForSkillHrid) + "Level"] * buff.multiplierPerSkillLevel;
                buff.flatBoost *= factor;
                buff.ratioBoost *= factor;
                const known = buffs[buff.uniqueHrid];
                if (!known || buff.flatBoost + buff.ratioBoost > known.flatBoost + known.ratioBoost) {
                    buffs[buff.uniqueHrid] = buff;
                }
            }
        }
    }
    return Object.values(buffs);
}

// The damage of each party member over the targets, in arbitrary units, with the auras on. An estimate from the
// stats, not a simulation: a simulation's own noise is larger than one level. Other buffs cast during the fight are
// left out.
function partyDamage(members, targets) {
    const auras = auraBuffs(members.map((member) => ({ ...member, player: buildPlayer(member.dto, member.sources) })));
    const weight = targets.reduce((sum, target) => sum + target.count * target.hitpoints, 0);
    return members.map(({ dto, sources, abilities }) => {
        const { combatDetails } = buildPlayer(dto, [...sources, { id: null, buffs: auras }]);
        return targets.reduce((sum, target) =>
            sum + target.count * target.hitpoints * damagePerSecond(combatDetails, abilities, target), 0) / weight;
    });
}

const CHARM_SLOT = "/equipment_types/charm";
const PLAN_CHARM_ENHANCEMENT = 3;
const planCharm = (skill) => `/items/expert_${skill}_charm`;

// The share of the XP each skill gets (kernel: addExperienceGain): 30% to the weapon's primary skill, 70% to the
// charm's skill, or split over the combat style's skills without a charm. Includes the skill's own XP bonus.
function xpShares(details) {
    const stats = details.combatStats;
    const shares = {};
    const add = (hrid, share) => {
        const skill = styleName(hrid);
        shares[skill] = (shares[skill] ?? 0) + share * (1 + (stats[skill + "Experience"] ?? 0));
    };
    const skills = combatStyleDetailMap[stats.combatStyleHrid].skillExpMap;
    add(stats.primaryTraining, 0.3);
    if (stats.focusTraining && skills[stats.focusTraining]) {
        add(stats.focusTraining, 0.7);
    } else {
        Object.keys(skills).forEach((hrid) => add(hrid, 0.7 / Object.keys(skills).length));
    }
    return shares;
}

// members: the party, each { dto, sources, abilities, dps } with dto and sources as for computeRecoverStats,
// abilities: [{ hrid, level }] in usable slots, and dps from a simulation (or 0), which weighs the players.
// index: whose levels to plan. zone: { zoneHrid, difficultyTier } or { labyrinthHrid, roomLevel }.
// xpPerHour: that player's total XP/h with the charm in dto, or 0 if unknown (then no hours).
// Returns { steps: [{ skill, level, ownGain, partyGain, auraGain, totalGain, xp, hours }],
//           regen: [{ skill, level, target, perTick, xp, hours }] }; gains are ratios, totalGain is the party's.
// auraGain is the part of partyGain that teammates add: only a stronger aura changes their damage.
export function computeLevelPlan(members, index, zone, xpPerHour, count = 10) {
    const { dto, sources } = members[index];
    const details = buildPlayer(dto, sources).combatDetails;
    const sharesWith = (skill) => xpShares(buildPlayer(
        { ...dto, equipment: { ...dto.equipment, [CHARM_SLOT]: { hrid: planCharm(skill), enhancementLevel: PLAN_CHARM_ENHANCEMENT } } },
        sources
    ).combatDetails);
    const ownShares = Object.values(xpShares(details)).reduce((sum, share) => sum + share, 0);
    // XP/h before the skills' own bonuses. 1 stands in when it is unknown: the order doesn't depend on it.
    const rate = (xpPerHour || 1) / ownShares;

    const regen = [];
    const recover = computeRecoverStats(dto, sources);
    for (const [skill, pool] of [["stamina", recover.hitpoints], ["intelligence", recover.manapoints]]) {
        const next = pool.thresholds[0];
        const xp = next && xpBetween(pool.level, next.level);
        if (xp) {
            const hours = xpPerHour ? xp / (rate * sharesWith(skill)[skill]) : null;
            regen.push({ skill, level: pool.level, target: next.level, perTick: next.perTick, xp, hours });
        }
    }

    const steps = [];
    const targets = zoneTargets(zone).map((target) => ({ ...target, hitpoints: targetStats(target, "smash").hitpoints }));
    if (!targets.length) {
        return { steps, regen };
    }

    // Attack, the weapon's primary skill, its damage skill and what an equipped aura scales with. Only skills this
    // combat style trains: a charm for any other does nothing.
    const style = styleName(details.combatStats.combatStyleHrid);
    const trainable = combatStyleDetailMap[details.combatStats.combatStyleHrid].skillExpMap;
    const auraSkills = members[index].abilities.flatMap(({ hrid }) => abilityDetailMap[hrid]?.abilityEffects ?? [])
        .flatMap((effect) => effect.buffs ?? []).map((buff) => styleName(buff.multiplierForSkillHrid || "")).filter(Boolean);
    const skills = [...new Set([
        "attack", styleName(details.combatStats.primaryTraining), ["ranged", "magic"].includes(style) ? style : "melee", ...auraSkills,
    ])].filter((skill) => trainable["/skills/" + skill]);

    const levels = Object.fromEntries(skills.map((skill) => [skill, dto[skill + "Level"]]));
    const damageAt = (changed) => {
        const levelled = { ...dto };
        for (const [skill, level] of Object.entries({ ...levels, ...changed })) {
            levelled[skill + "Level"] = level;
        }
        return partyDamage(members.map((member, i) => i === index ? { ...member, dto: levelled } : member), targets);
    };
    const start = damageAt({});
    // What one unit of each player's estimate is worth in the simulation.
    const simulated = members.every((member) => member.dps > 0);
    const weights = members.map((member, i) => simulated ? member.dps / start[i] : 1);
    const party = (damage) => damage.reduce((sum, value, i) => sum + value * weights[i], 0);

    const shares = Object.fromEntries(skills.map((skill) => [skill, sharesWith(skill)]));
    const nextXp = (skill) => xpBetween(levels[skill], levels[skill] + 1);
    // XP still missing to the next level. The 30% for the primary skill keeps counting while another charm is worn.
    const missing = Object.fromEntries(skills.map((skill) => [skill, nextXp(skill)]));
    let now = start;
    let hours = 0;
    while (steps.length < count) {
        const open = skills.filter((skill) => missing[skill] !== null);
        if (!open.length) {
            break;
        }
        const after = Object.fromEntries(open.map((skill) => [skill, damageAt({ [skill]: levels[skill] + 1 })]));
        const partyGain = (skill) => party(after[skill]) / party(now) - 1;
        // DPS per hour with each charm, counted over whole levels so the order doesn't jump to an almost finished one.
        const value = (charm) => open.reduce((sum, skill) => sum + (shares[charm][skill] ?? 0) * partyGain(skill) / nextXp(skill), 0);
        const charm = open.reduce((best, skill) => value(skill) > value(best) ? skill : best);

        const time = (skill) => shares[charm][skill] ? missing[skill] / (rate * shares[charm][skill]) : Infinity;
        const done = open.reduce((first, skill) => time(skill) < time(first) ? skill : first);
        const elapsed = time(done);
        hours += elapsed;
        open.forEach((skill) => missing[skill] -= elapsed * rate * (shares[charm][skill] ?? 0));

        const ownPart = (after[done][index] - now[index]) * weights[index] / party(now);
        steps.push({
            skill: done, level: levels[done] + 1,
            ownGain: after[done][index] / now[index] - 1, partyGain: partyGain(done), auraGain: partyGain(done) - ownPart, totalGain: party(after[done]) / party(start) - 1,
            xp: nextXp(done), hours: xpPerHour ? hours : null,
        });
        levels[done]++;
        missing[done] = nextXp(done);
        now = after[done];
    }
    return { steps, regen };
}
