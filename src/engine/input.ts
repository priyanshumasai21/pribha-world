import type * as THREE from 'three';

/** Object the walker raycasts against to find the ground (Google tiles group or fallback scene). */
export const groundTarget: { current: THREE.Object3D | null } = { current: null };

/** Keys pressed via on-screen touch buttons, merged with the keyboard. */
export const virtualKeys = new Set<string>();

/** Look deltas fed by touch UI (radians), consumed each frame. */
export const virtualLook = { yaw: 0, pitch: 0 };

/** Viewer's look offset during the guided tour (added to the tour rig's heading). */
export const tourLook = { yaw: 0, pitch: 0 };

/** Values the tour HUD polls without re-rendering React every frame. */
export const tourHud = { heading: 0 };
