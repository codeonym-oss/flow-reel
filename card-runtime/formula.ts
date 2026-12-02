// The formula card's runtime (GH-265): draws each TeX formula with KaTeX, shrinks them together until the widest and
// the stack fit the card, and shows them one after another. KaTeX's fonts come with the runtime: nothing loads from
// the network.
import katex from "katex";
import "katex/dist/katex.min.css";
import { buildTimes, card, ready } from "./page.ts";

interface FormulaProps { formulas: string[]; reveal: "build" | "none" }

ready(async () => {
  const { formulas, reveal } = card.props as unknown as FormulaProps;
  const box = document.getElementById("fr-formula")!;
  const rows = formulas.map((formula) => {
    const row = document.createElement("div");
    // A formula KaTeX can't read was refused in the record phase; here it would throw and fail the render.
    katex.render(formula, row, { displayMode: true, throwOnError: true, output: "html" });
    box.append(row);
    return row;
  });
  await document.fonts.ready;
  // Shrink, never grow, until every formula and the whole stack fit.
  const fit = () => rows.some((row) => row.scrollWidth > box.clientWidth) || box.scrollHeight > box.clientHeight;
  for (let size = 64; size > 18 && fit(); size -= 2) box.style.fontSize = `${size - 2}px`;
  if (reveal === "none") return;
  const { start, step } = buildTimes(rows.length);
  rows.forEach((row, i) => row.animate([{ opacity: 0, transform: "translateY(.25em)" }, { opacity: 1, transform: "none" }],
    { duration: Math.min(600, Math.max(300, step * 0.8)), delay: start + i * step, fill: "both", easing: "cubic-bezier(.2,.7,.2,1)" }));
});
