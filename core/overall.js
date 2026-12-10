// v0.63.0: Overall (OVR), the one number that says how good a fighter is.
//
// Power is still the stat that sets health and attack (core/combat.js), and
// it's still what training grows. Overall adds what Aura, Clutch and Chaos
// are worth in a fight, measured in Power: 6,000-fight sims per stat show
// 0 → 100 Aura is worth about 6 Power, 0 → 100 Clutch about 2 Power, and
// Chaos about nothing (it only makes hits swing more), so Chaos gets a token
// weight. It's centred on the roster's average Aura (72), Clutch (73) and
// Chaos (45), so a fighter with average side stats has Overall = Power, and
// one with low Aura and Clutch (most created fighters) rates a point or two
// below his Power. Rankings, contracts, AI decisions, grades and the
// headline number on cards use Overall; progression stays on Power.

export const OVR_W = { aura: 0.06, clutch: 0.02, chaos: 0.01 };
export const OVR_MID = { aura: 72, clutch: 73, chaos: 45 };

// Overall from raw numbers (power and the three side stats).
export function ovrOf(power, aura, clutch, chaos) {
  const side = OVR_W.aura * ((aura ?? OVR_MID.aura) - OVR_MID.aura)
    + OVR_W.clutch * ((clutch ?? OVR_MID.clutch) - OVR_MID.clutch)
    + OVR_W.chaos * ((chaos ?? OVR_MID.chaos) - OVR_MID.chaos);
  return Math.max(1, Math.min(99, Math.round((power ?? 50) + side)));
}

// Overall for anything with stats: a league player ({ power, aura, ... }),
// a roster character ({ powerLevel, ... }) or a trading card ({ power, ... }).
// `power` overrides the fighter's Power (e.g. potential, or a fight-day Power).
export function ovr(x, power) {
  if (!x) return 0;
  const pw = power ?? x.power ?? x.powerLevel;
  return ovrOf(pw, x.aura, x.clutch, x.chaos);
}

// The most Overall a fighter can reach with his current side stats.
export const ovrMax = (p) => ovr(p, Math.min(99, Math.max(p.power ?? p.powerLevel ?? 0, p.potential ?? 0)));
