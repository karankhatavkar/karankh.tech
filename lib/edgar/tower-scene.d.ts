import type { TowerHandle } from "./tower";

/** Resolves to true once the scene is running, or to false where WebGL 2 is
 *  missing. Stops when `tower.signal` aborts. */
export function buildScene(tower: TowerHandle): Promise<boolean>;
