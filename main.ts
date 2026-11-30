// Apex-Ultra V8 V58 — BTC scalp race bot (btc-race-4h-20261129-1500). 5-layer: L1 anti-chop, L2 trend+pure-LP, L3 $200 scale-in, L4 stop/trailing/staged exit, L5 quota engine (probe/trim/stale-exit). Deterministic: integer math only, no clock/env/random.
import { runBars } from './vendor/makefun-bars.ts';
const SYM = 'CBBTC';
const MIC = 1_000_000n;
const TRANCHE = 200n * MIC;
const PROBE = 206_500_000n;
const STOP_BPS = 77n, TRAIL_ARM = 30n, TRAIL_GIVE = 115n, TRIM_BPS = 212n, STALE_GAIN = 100n;
const closes: bigint[] = []; const pureLs: bigint[] = [];
let emaF = 0n, emaS = 0n, peakGain = 0n, entryBar = -1, trades = 0, lastProbeFill = -100, probePending = false, probeBar = -1, exiting = false, exitStage = 0, trimmed = false;
function isqrt(n: bigint): bigint { if (n < 2n) return n; let x = n; let y = (x + 1n) / 2n; while (y < x) { x = y; y = (x + n / x) / 2n; } return x; }
function roc(k: number, c: bigint): bigint | null { const n = closes.length; return n > k ? ((c - closes[n - 1 - k]) * 10000n) / closes[n - 1 - k] : null; }
async function onBatch(state: any, batch: any): Promise<any[]> {
  const s: number = state.seq - state.warmupBars;
  for (const f of batch.fills) if (f.status === 'filled') trades++;
  const c: bigint | null = state.close(SYM);
  if (c === null || state.warmingUp) return [];
  closes.push(c);
  if (emaF === 0n) { emaF = c * 1000n; emaS = c * 1000n; } else { emaF += ((c * 1000n - emaF) * 105n) / 1000n; emaS += ((c * 1000n - emaS) * 44n) / 1000n; }
  const dep = state.depthAt(SYM);
  const pl = dep === null ? 0n : (dep[0] * 1_000_000n) / isqrt(c);
  pureLs.push(pl);
  const held = state.positions.get(SYM);
  const qty: bigint = held ? held.qty : 0n;
  const cost: bigint = held ? held.cost : 0n;
  const val: bigint = qty > 0n ? state.value(SYM, qty) : 0n;
  const gain: bigint = qty > 0n && cost > 0n ? ((val - cost) * 10000n) / cost : 0n;
  if (qty > 0n) { if (entryBar < 0) { entryBar = s; peakGain = gain; } if (gain > peakGain) peakGain = gain; } else { entryBar = -1; peakGain = 0n; trimmed = false; exiting = false; exitStage = 0; }
  if (probePending && qty === 0n && s > probeBar) probePending = false;
  const n = closes.length;
  const r35 = roc(35, c), r10 = roc(10, c);
  let rangeBps: bigint | null = null, er1000: bigint | null = null;
  if (n >= 31) { let mx = 0n, mn = closes[n - 1], sum = 0n; for (let k = 0; k < 30; k++) { const cc = closes[n - 1 - k]; if (cc > mx) mx = cc; if (cc < mn) mn = cc; const d = closes[n - 1 - k] - closes[n - 2 - k]; sum += d < 0n ? -d : d; } rangeBps = ((mx - mn) * 10000n) / c; const dd = c - closes[n - 31]; const ad = dd < 0n ? -dd : dd; er1000 = sum > 0n ? (ad * 1000n) / sum : 0n; }
  const plChg: bigint | null = pureLs.length > 24 && pureLs[pureLs.length - 25] > 0n ? ((pl - pureLs[pureLs.length - 25]) * 10000n) / pureLs[pureLs.length - 25] : null;
  const l2 = r35 !== null && r10 !== null && plChg !== null && rangeBps !== null && er1000 !== null && emaF > emaS && r35 >= 51n && plChg >= 10n && r10 < 79n && rangeBps >= 57n && er1000 >= 340n;
  const buy = (amt: bigint) => { let a = amt; if (a > state.cash) a = state.cash; const room = state.weightRoom(SYM); if (a > room) a = room; return a >= 100n * MIC ? [{ side: 'buy', symbol: SYM, notional_quote_units: a, max_slippage_bps: 12 }] : []; };
  if (qty > 0n) {
    if (probePending && s >= probeBar + 1) { probePending = false; lastProbeFill = s; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100 }]; }
    if (!exiting) { if (gain <= -STOP_BPS || (peakGain >= TRAIL_ARM && gain <= peakGain - TRAIL_GIVE) || (entryBar >= 0 && entryBar < 220 && s - entryBar >= 60 && gain < STALE_GAIN)) { exiting = true; exitStage = 0; } }
    if (exiting) { if (exitStage === 0) { exitStage = 1; const hq = qty / 2n; return hq > 0n ? [{ side: 'sell', symbol: SYM, qty: hq, max_slippage_bps: 100 }] : []; } exiting = false; exitStage = 0; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100 }]; }
    if (!trimmed && gain >= TRIM_BPS && val >= 200n * MIC) { trimmed = true; const hq = qty / 2n; return hq > 0n ? [{ side: 'sell', symbol: SYM, qty: hq, max_slippage_bps: 100 }] : []; }
    if (l2) return buy(TRANCHE);
    return [];
  }
  if (s >= 200 && trades < 20 && !probePending && s - lastProbeFill >= 12) { if (l2) return buy(TRANCHE); const o = buy(PROBE); if (o.length > 0) { probePending = true; probeBar = s; } return o; }
  if (l2) return buy(TRANCHE);
  return [];
}
await runBars({ onBatch });
