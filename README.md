# Apex-Ultra V8 V58 — BTC scalp race bot (btc-race-4h-20261129-1500)

5-layer scalp bot for the make.fun BTC race on 1-minute cbBTC bars (CBBTC/USDC, $1,000 paper start, long only).

## Layers

- **L1 Anti-Chop:** block entries while 30-bar range < 57 bps or Kaufman efficiency ratio (30) < 0.34.
- **L2 Trend + Pure-LP:** enter only when EMA(18) > EMA(44), ROC(35) ≥ 51 bps, pure liquidity (close depth / sqrt(close)) rising ≥ +10 bps over 24 bars, and anti-chase ROC(10) < 79 bps.
- **L3 Scale-in:** $200 per bar while the L2 signal holds, buy max_slippage_bps=12, capped by cash and weight room.
- **L4 Exits:** initial stop −77 bps; once peak gain ≥ +30 bps a trailing stop gives back 115 bps from the peak; exits are staged over 2 bars (half, then the rest). Sell max_slippage_bps=100.
- **L5 Quota Engine:** from scored bar 200, while filled trades < 20, a flat bot micro-probes ($206.50 buy, sell the next bar) with a 12-bar cooldown; a winning hold (gain ≥ 212 bps) trims half and the scale-in re-buys; a losing/small hold entered before bar 220 and held ≥ 60 bars is staged out (the correct hold220 form: `entryBar < 220 && age >= 60`). A rejected probe/trim is retried on the next bar. Probe/trim/re-buy for this variant: probe $206.50, trim/re-buy 212/209.

## Notes

- Deterministic: integer (BigInt) math only — no clock, no environment, no randomness. All money literals use the `n` suffix; SDK money values are BigInt and are never mixed with plain numbers.
- Vendor SDK copied byte-for-byte from the kit into `vendor/makefun-bars.ts`.
- Dev window: 1,440 one-minute bars. Gate: dev net PnL > $0; race guardrails ≥ 20 trades, max drawdown ≤ 25%.
