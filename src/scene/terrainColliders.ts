/**
 * Shared registry of terrain boulder footprints (world XZ circles),
 * filled by LunarTerrain and consumed by the EVA locomotion colliders.
 */

export interface TerrainCollider {
  x: number;
  z: number;
  r: number;
}

export const TERRAIN_COLLIDERS: TerrainCollider[] = [];
