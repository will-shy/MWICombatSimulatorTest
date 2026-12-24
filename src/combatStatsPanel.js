// The Combat Stats panel: groups the rows of index.html (Damage, Survival, Special, Experience) and
// hides what says nothing about the current build: stats at their empty value, and the accuracy and
// damage of combat styles that neither the weapon nor an equipped ability uses. The "Show all" switch
// (remembered) shows every row. Rows keep their ids, so main.js fills them as before.

const SHOW_ALL_KEY = "combatStatsShowAll";
const STYLES = ["stab", "slash", "smash", "ranged", "magic"];

const GROUPS = {
    damage: [
        "combatStyleHrid", "damageType",
        ...STYLES.flatMap((style) => [style + "AccuracyRating", style + "MaxDamage"]),
        "defensiveMaxDamage", "attackInterval", "attackSpeed", "castSpeed", "abilityHaste",
        "criticalRate", "criticalDamage", "autoAttackDamage", "abilityDamage",
        "physicalAmplify", "waterAmplify", "natureAmplify", "fireAmplify",
        "armorPenetration", "waterPenetration", "naturePenetration", "firePenetration", "taskDamage",
    ],
    survival: [
        "maxHitpoints", "maxManapoints", "overallResistance",
        "totalArmor", "totalWaterResistance", "totalNatureResistance", "totalFireResistance",
        "stabEvasionRating", "slashEvasionRating", "smashEvasionRating", "rangedEvasionRating", "magicEvasionRating",
        "tenacity", "totalThreat", "healingAmplify", "lifeSteal", "manaLeech", "hpRegenPer10", "mpRegenPer10",
        "foodHaste", "drinkConcentration",
    ],
    special: [
        "parry", "mayhem", "pierce", "curse", "fury", "weaken", "ripple", "bloom", "blaze", "finisher",
        "smite", "shatter", "overkill", "echo", "fortify", "consistency",
        "physicalThorns", "elementalThorns", "talismanPower", "talismanSlots",
    ],
    experience: [
        "primaryTraining", "focusTraining", "combatExperience", "staminaExperience", "intelligenceExperience",
        "attackExperience", "defenseExperience", "meleeExperience", "rangedExperience", "magicExperience",
    ],
};

const KEY_STATS = new Set(["maxHitpoints", "maxManapoints", "overallResistance"]);
// Worth seeing even at 0.
const ALWAYS_SHOWN = new Set(["criticalRate", "criticalDamage"]);
// Every unit has 100 threat; only a change from it is worth a row.
const BASE_VALUES = { totalThreat: 100 };

const rowOf = (stat) => document.getElementById("combatStat_" + stat).parentElement;
const styleOf = (stat) => STYLES.find((style) => stat === style + "AccuracyRating" || stat === style + "MaxDamage");

export function initCombatStatsPanel() {
    const panel = document.getElementById("combatStatsPanel");
    const toggle = document.getElementById("combatStatsShowAll");
    for (const [name, stats] of Object.entries(GROUPS)) {
        const group = document.createElement("div");
        group.className = "stat-group";
        const heading = document.createElement("div");
        heading.className = "stat-group-title";
        heading.setAttribute("data-i18n", "common:combatStatsPanel." + name);
        group.append(heading, ...stats.map(rowOf));
        panel.append(group);
    }
    KEY_STATS.forEach((stat) => rowOf(stat).classList.add("stat-key"));

    toggle.checked = localStorage.getItem(SHOW_ALL_KEY) === "true";
    panel.classList.toggle("show-all", toggle.checked);
    toggle.addEventListener("change", () => {
        localStorage.setItem(SHOW_ALL_KEY, toggle.checked);
        panel.classList.toggle("show-all", toggle.checked);
    });
}

// Call after the values are filled in. `combatStyles` are the style hrids the build attacks with.
export function filterCombatStats(combatStats, combatStyles) {
    const used = new Set([...combatStyles].map((hrid) => hrid?.split("/").pop()));
    const isEmpty = (stat) => {
        if (ALWAYS_SHOWN.has(stat)) return false;
        const style = styleOf(stat);
        if (style) return !used.has(style);
        if (stat === "defensiveMaxDamage") return !combatStats.defensiveDamage;
        if (stat === "focusTraining") return !combatStats.focusTraining;
        const value = parseFloat(document.getElementById("combatStat_" + stat).textContent);
        return value === (BASE_VALUES[stat] ?? 0);
    };
    for (const stats of Object.values(GROUPS)) {
        const empty = stats.map((stat) => {
            const hidden = isEmpty(stat);
            rowOf(stat).classList.toggle("stat-empty", hidden);
            return hidden;
        });
        rowOf(stats[0]).parentElement.classList.toggle("stat-empty", empty.every(Boolean));
    }
}
