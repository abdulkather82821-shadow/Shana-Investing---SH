import type { Run } from './engine.js';

/** Stored inside the user's own (encrypted or row-secured) document. */
export interface GameData {
  activeId: string;
  runs: Record<string, Run>; // by scenario id
  claimed: Record<string, number>; // mission period key -> XP
  watch: string[];
}
export const emptyGame = (): GameData => ({ activeId: 'career', runs: {}, claimed: {}, watch: [] });
