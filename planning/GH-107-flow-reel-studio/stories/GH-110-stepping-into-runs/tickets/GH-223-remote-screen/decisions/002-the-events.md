# 002: Pointer, wheel, keys and paste, as the browser gives them

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **Pointer:** `move`, `down` and `up` with the button, at a point given as a share of the picture's width and
  height. Moves are sent at most 30 times a second.
- **Wheel:** whole notches up, down, left or right (`xdotool click 4` to `7`).
- **Keys:** each key press with its DOM `key` and the modifiers held. A printable key with no Ctrl, Alt or Meta is
  typed as text (`xdotool type`), so any layout's characters arrive as the person meant them; any other press is
  sent as a key combination (`xdotool key ctrl+a`). Releases aren't sent.
- **Paste:** the studio sends the pasted text; the container puts it on the display's clipboard (`xclip`) and presses
  Ctrl+V.
- **Not now:** copying out of the app into the person's clipboard, and dragging files in. A file chooser opens on the
  display and can be used there.
- **Keys the studio's browser keeps** (Ctrl+W, Ctrl+T, Ctrl+L and the like) never reach the page; the docs say so.
