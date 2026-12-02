// The code card's runtime (GH-246): highlights the code with Shiki in the theme's colours, fits it in its window, and
// schedules its reveal, line by line or typed, then picks out the highlighted lines.
import { createCssVariablesTheme, createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { bundledLanguages } from "shiki/langs";
import { buildTimes, card, ready } from "./page.ts";

interface CodeProps { code: string; language: string; start: number; highlight: number[]; reveal: "lines" | "type" | "none" }

const theme = createCssVariablesTheme({ name: "fr", variablePrefix: "--fr-code-", fontStyle: true });

ready(async () => {
  const { code, language, start, highlight, reveal } = card.props as unknown as CodeProps;
  const langs = language === "text" ? [] : [bundledLanguages[language as keyof typeof bundledLanguages]];
  const highlighter = await createHighlighterCore({ themes: [theme], langs, engine: createJavaScriptRegexEngine({ forgiving: true }) });
  const { tokens } = highlighter.codeToTokens(code, { lang: language, theme: "fr" });
  const pre = document.getElementById("fr-code")!;
  const picked = new Set(highlight);
  const typedChars = tokens.map((line) => line.reduce((n, t) => n + [...t.content].length, 0));
  const total = typedChars.reduce((a, b) => a + Math.max(1, b), 0);
  const { start: t0, end } = buildTimes(tokens.length);
  const focus = reveal === "none" ? card.enterMs + 300 : end + 200;
  let at = t0;
  tokens.forEach((line, i) => {
    const row = document.createElement("div");
    row.className = "ln" + (picked.size ? (picked.has(start + i) ? " hi" : " dim") : "");
    row.style.setProperty("--fr-focus", `${focus}ms`);
    const num = document.createElement("span");
    num.className = "num";
    num.textContent = String(start + i);
    const txt = document.createElement("span");
    txt.className = "txt";
    for (const token of line) {
      const span = document.createElement("span");
      span.textContent = token.content;
      if (token.color) span.style.color = token.color;
      if (token.fontStyle && token.fontStyle & 1) span.style.fontStyle = "italic";
      if (token.fontStyle && token.fontStyle & 2) span.style.fontWeight = "700";
      txt.append(span);
    }
    if (!line.length) txt.textContent = " ";
    row.append(num, txt);
    pre.append(row);
    if (reveal === "lines") {
      const step = (end - t0) / tokens.length;
      row.animate([{ opacity: 0, transform: "translateX(-1.2rem)" }, { opacity: 1, transform: "none" }],
        { duration: Math.min(450, Math.max(200, step * 2)), delay: t0 + i * step, fill: "both", easing: "cubic-bezier(.2,.7,.2,1)" });
    } else if (reveal === "type") {
      // Each line types for its share of the build, a character at a time, behind a caret; empty lines take one step.
      const chars = Math.max(1, typedChars[i]);
      const ms = (end - t0) * chars / total;
      row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: at, fill: "both" });
      txt.style.clipPath = "inset(0 100% 0 0)";
      txt.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
        { duration: ms, delay: at, fill: "both", easing: `steps(${chars}, end)` });
      const caret = document.createElement("span");
      caret.className = "caret";
      txt.append(caret);
      caret.animate([{ left: "0ch", opacity: 1 }, { left: `${typedChars[i]}ch`, opacity: 1 }],
        { duration: ms, delay: at, fill: "none", easing: `steps(${chars}, end)` });
      at += ms;
    }
  });
  await document.fonts.ready;
  // Shrinks the code until it fits its window, whatever its longest line and its number of lines.
  const stage = pre.parentElement!;
  const scale = Math.min(1, stage.clientWidth / pre.scrollWidth, stage.clientHeight / pre.scrollHeight);
  if (scale < 1) pre.style.transform = `scale(${scale})`;
});
