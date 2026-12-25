import type { TourHandle } from "./tour";

/** Resolves once the scene is running, or without doing anything where WebGL 2
 *  is missing. Stops when `tour.signal` aborts. */
export function buildScene(tour: TourHandle): Promise<void>;
