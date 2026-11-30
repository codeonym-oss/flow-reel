# GH-248 implementation

1. `src/composer/cards/chart.ts`: `checkChart` (kind, labels, series, unit, reveal, kicker, title) and `chartBody`:
   axes with round ticks, grouped bars, lines with points, a donut with its legend. → check:
   `test/unit/chart-card.test.ts`.
2. Wiring: `chart` in `CARD_WORDS`, `KINDS`, `card.chart`, `ChartCard` in `src/index.ts`. → check: typecheck.
3. Colours (decision 002). → check: unit, six colours for any accent.
4. Docs: the cards guide, CONTEXT.md. → check: e2e frames of a bar (ink), a line (paper) and a donut (ember) chart,
   growing then whole.
