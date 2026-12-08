import abilityDetailMap from "./data/abilityDetailMap.json";
import itemDetailMap from "./data/itemDetailMap.json";

// Players learn abilities from ability books, so an ability with no book is monster-only
// (Dragonbreath, Promote) and has no place in a player's ability pickers.
const LEARNABLE = new Set(
    Object.values(itemDetailMap)
        .map((item) => item.abilityBookDetail?.abilityHrid)
        .filter(Boolean)
);

export function playerAbilities() {
    return Object.values(abilityDetailMap).filter((ability) => LEARNABLE.has(ability.hrid));
}

// Picker groups, in display order. A damaging ability goes under its combat style; one that heals
// or revives under heal; everything else (self buffs, auras, taunts) under buff.
export const ABILITY_GROUPS = ["stab", "slash", "smash", "ranged", "magic", "heal", "buff"];

export function abilityGroup(ability) {
    const effects = ability.abilityEffects ?? [];
    const damage = effects.find((effect) => effect.effectType === "/ability_effect_types/damage");
    if (damage?.combatStyleHrid) {
        const style = damage.combatStyleHrid.split("/").pop();
        if (ABILITY_GROUPS.includes(style)) return style;
    }
    if (effects.some((effect) => effect.effectType === "/ability_effect_types/heal" ||
        effect.effectType === "/ability_effect_types/revive")) {
        return "heal";
    }
    return "buff";
}
