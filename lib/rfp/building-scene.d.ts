import type { TourHandle } from "./tour";

/** Resolves to true once the scene is running, or to false where WebGL 2 is
 *  missing. Stops when `tour.signal` aborts. */
export function buildScene(tour: TourHandle): Promise<boolean>;
