// items.js — pickups you collect and use: cabai, kerupuk, banana peel, gold coin.
export const ITEM_TYPES = {
  cabai:   { name: 'Cabai Turbo',  icon: '🌶', color: '#ef233c', blurb: 'SPACE: fiery boost' },
  kerupuk: { name: 'Kerupuk Shield', icon: '🍘', color: '#f4a261', blurb: 'SPACE: cracker shield' },
  pisang:  { name: 'Kulit Pisang', icon: '🍌', color: '#ffd60a', blurb: 'SPACE: drop a peel' },
  koin:    { name: 'Koin Emas',    icon: '🪙', color: '#ffb703', blurb: 'instant +points & mini-boost' },
};
const CYCLE = ['cabai', 'koin', 'kerupuk', 'pisang', 'cabai', 'kerupuk', 'koin', 'pisang'];

// Lay item rows across the circuit; each row offers three lanes to choose from.
export function plantPickups(segs) {
  let row = 0;
  for (let i = 26; i < segs.length - 8; i += 21, row++) {
    [-0.55, 0, 0.55].forEach((lane, k) => {
      segs[i + (k % 2)].pickups.push({ type: CYCLE[(row + k) % CYCLE.length], off: lane, takenLap: -1, bob: (row * 3 + k) * 0.7 });
    });
  }
}

export function freshPeels() { return []; }

// Using the held item mutates race state through the hooks main.js passes in.
export function useItem(state, hooks) {
  const held = state.heldItem;
  if (!held || state.mode !== 'race') return false;
  state.heldItem = null;
  if (held === 'cabai') { state.boostTime = Math.max(state.boostTime, 2.4); hooks.banner('🌶 CABAI TURBO!'); hooks.sound('boost'); }
  if (held === 'kerupuk') { state.shieldTime = 9; hooks.banner('🍘 KERUPUK SHIELD UP'); hooks.sound('shield'); }
  if (held === 'pisang') {
    state.peels.push({ z: state.playerZ - 500, off: state.playerX, lap: state.lap, born: state.raceTime });
    hooks.banner('🍌 PEEL DROPPED!'); hooks.sound('drop');
  }
  return true;
}
