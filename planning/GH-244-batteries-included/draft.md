# Batteries included

## Goal

Whatever a person wants to show or explain in a reel, flow-reel can do it, with no tool beside it: what the app does,
and the ideas behind it (a diagram, a piece of code, a chart), in a reel and in the studio. A person should never have
to say "flow-reel can't do that" when it is possible.

## Why now

The studio (GH-107) made runs visible and steerable. What a reel can show is still mostly the app itself, a few cards
and overlays. Explaining a design, an algorithm or a number takes another tool today.

## How it runs

It is a **continuous** epic (decision 001): it grows a story at a time, and a story grows a ticket at a time, each time
something useful comes up. Every feature lands in the core library first, as words a script uses; the studio shows and
edits what the library can do.

## Stories, in order

1. **GH-245: Explain with diagrams, code and charts:** cards that draw a Mermaid diagram, highlighted code and charts, animated.
2. **GH-257: A studio that writes scripts:** an editor with completion, new scripts, and a reel's chapters to copy.
3. **GH-264: Formulas and music:** a formula card, and music under the voice.
4. **GH-272: More ways to share a reel:** a poster from any moment.
5. **GH-275: More ways to explain:** a table card.
4. More, as they come up.

## Not part of it

- Anything that needs a network at render time: reels stay reproducible offline (GH-76 decision 003).
- Releases and `main`: the work merges into `studio`.
