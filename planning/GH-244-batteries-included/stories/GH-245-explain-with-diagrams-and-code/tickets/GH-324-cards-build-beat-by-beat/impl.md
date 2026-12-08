# GH-324 implementation

Read first: `card-runtime/diagram.ts`, `card-runtime/page.ts` (`buildTimes`), `src/composer/cards/diagram.ts`,
`src/composer/cards/catalog.ts` (`steps`), `src/composer/cards/words.ts`, `src/composer/steps.ts`,
`src/composer/timeline.ts` (`placeCards`), `src/composer/phases/plan.ts`, the GH-247 and GH-300 decisions.

1. Props: `beats` on `card.diagram` (`{ through: number, say: string }[]`, `through` rising, within the source's lines,
   last one may be omitted = the end) and `card.steps` (one sentence per step). Checked where the script calls the
   card; a diagram type other than flowchart or sequence refuses beats. → check: `test/unit/diagram-card.test.ts`,
   `cards.test.ts`: bad beats throw naming the beat.
2. Record (decision 001), in `stageOf`'s `card` word (`src/composer/phases/record.ts`): beat 1's sentence opens the
   card's step (`timer.comment`, then the card's action as today); each later beat is `timer.comment(say)` followed by
   an empty `timer.action`, so it is a step of its own; then `timer.close()` ends the last beat's step, so it never
   takes in the script's next action. (Corrected while building: the event records no `beatSteps`; the timeline finds
   the card's first step by the card's time, and the beat count is the props' `beats`.) → check: stage units: a card with three beats makes three
   steps, the next app action opens a fourth.
3. Timeline (`src/composer/timeline.ts`), the crux: today a step after a card maps to after the card's insertion, and
   a card lasts until its own step's speech ends. With beats: the card lasts until the last beat's speech ends; a beat
   step starts when the beat before it ends (start + clip + 200 ms), inside the card, and adds no hold of its own.
   Plan passes each beat's start in card time to the card page (`props.beatsMs`). → check: `test/unit/timeline.test.ts`:
   a card with clips of 2 s, 3 s, 1 s lasts 6.6 s plus its way in and out, beats at 0, 2.2, 5.4 s; captions follow.
4. Runtime: `buildTimes` takes the beats: each beat builds its parts from its start to 60% of its own span. Diagram:
   map parts to source lines (decision 002), actor box, label and line as one part. Steps: step i lights at beat i.
   Without beats, unchanged. → check: e2e frames: a sequence diagram with three beats shows only beat 1's messages
   during beat 1; the rightmost participant has its label as soon as its box shows.
5. Docs: `language.md` (beats on diagram and steps, a card can carry speech), the cards guide, CONTEXT.md (**Beat**),
   the plugin's references. → check: plugin's docs tests.

Risk: the source-line mapping is per diagram type; an odd flowchart line (several chains, `&`) may map a node late.
The e2e covers both types with the two diagrams of the AiCA Keycloak and data-gateway reels.
