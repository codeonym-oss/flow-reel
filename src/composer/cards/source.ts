// What a card shows from text (GH-245): written in the script, or read from a file in the scripts folder and hashed.
import { readFileSync } from "node:fs";
import { type ScriptFiles, scriptFile } from "./brand.ts";
import { type CardFile, fileHash } from "./catalog.ts";

/** The text a card's `inline` prop or its `file` prop gives, exactly one of them; `word` names the card in errors. */
export function cardSource(v: Record<string, unknown>, inline: string, scripts: ScriptFiles, word: string):
  { text: string; file?: string; files: CardFile[] } {
  if ((v[inline] === undefined) === (v.file === undefined)) {
    throw new Error(`${word} takes either ${inline}, the text itself, or file, a file in the scripts folder`);
  }
  if (v.file !== undefined) {
    const { file, inside } = scriptFile(scripts, v.file, `${word}: file`);
    return { text: readFileSync(file, "utf8"), file: inside, files: [{ path: inside, sha256: fileHash(file) }] };
  }
  if (typeof v[inline] !== "string" || !(v[inline] as string).trim()) {
    throw new Error(`${word}: ${inline} must be non-empty text, got ${JSON.stringify(v[inline])}`);
  }
  return { text: v[inline] as string, files: [] };
}
