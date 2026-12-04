# Combat kernel (wasm)

`mwi_wasm.js` and `mwi_wasm_bg.wasm` are the combat kernel compiled from the Rust port in
[`willshy-combat-simulator`](../../../willshy-combat-simulator). `src/worker.js` runs every simulation
through them. Do not edit these files by hand.

Combat logic lives only in the Rust repo; this repo has no JS combat engine any more. The game data is
not compiled in: `worker.js` passes `src/combatsimulator/data/*.json` at start-up, so a game-data update
needs no rebuild here.

To update after a kernel change, from the Rust repo:

```sh
./build-wasm.sh
cp pkg/web/mwi_wasm.js pkg/web/mwi_wasm_bg.wasm ../MWICombatSimulatorTest/src/wasm/
cd parity && node run.mjs && node run.mjs --engine wasm   # both must match the recorded results
```

The regression check in `parity/` runs its scenarios on the kernel and compares the results with the
recorded ones in `parity/golden/`. It uses this repo's game data, test presets
(`src/combatsimulator/data/testPlayers/`) and player-import code. When a change is meant to alter
results, re-record with `node run.mjs --update` and say why in the commit.
