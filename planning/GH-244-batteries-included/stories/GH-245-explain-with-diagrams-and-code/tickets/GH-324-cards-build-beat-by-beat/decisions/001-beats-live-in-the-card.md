# 001: Beats live in the card's props

Decided with the person, 2026-12-08.

**Decision:** a card's beats are a `beats` prop, each with its sentence (`say`) and, for a diagram, the source line it
shows up to (`through`). The record phase turns each beat into a step with no action, opened while the card shows;
captions, transcript and `compare` see ordinary steps.

- **Why:** the words sit next to the diagram lines they explain, and nothing new is needed downstream of steps.
- **Not chosen:** several `comment()` calls before the card: nothing says which comment goes with which part, and two
  comments in a row already mean two steps.
- **Cost:** a card can now carry speech, which until now only `comment()` did. The language page says so.
