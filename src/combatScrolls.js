// The seals a player with combat scrolls has up: damage, critical rate, speed (cast speed for a magic
// weapon, attack speed otherwise), wisdom and combat drop. Set as `personalBuffs` on the player sent
// to the simulation worker. Shared by the simulator's "Combat scrolls" tick and the Optimization page.
export function combatScrolls(combatStyleHrid) {
    return [
        "/items/seal_of_damage",
        combatStyleHrid === "/combat_styles/magic" ? "/items/seal_of_cast_speed" : "/items/seal_of_attack_speed",
        "/items/seal_of_critical_rate",
        "/items/seal_of_wisdom",
        "/items/seal_of_combat_drop",
    ];
}
