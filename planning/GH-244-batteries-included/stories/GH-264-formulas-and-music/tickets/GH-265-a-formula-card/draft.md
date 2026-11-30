# A formula card

## Problem

Explaining a theoretical fact often needs its formula. Today it has to be an image made elsewhere.

## Fix

`card.formula({ formula: "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}", kicker?, title?, reveal? })`, or `file:` a `.tex`
file in the scripts folder, like `card.diagram`. KaTeX draws it offline in the card's theme. Several lines (`\\\\`)
appear one after another with `reveal: "build"` (the default); `"none"` shows them at once. A formula KaTeX can't
read fails where the script calls the card, with KaTeX's message.

## Done when

- The props are checked (unit) and a bad formula fails at record time with its message (unit).
- A reel with a formula card renders it (e2e cards).
- Docs: the cards reference.
