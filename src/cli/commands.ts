// The CLI's commands, by name, in the order its help lists them.
import type { Command } from "./command.ts";
import { cancel } from "./cancel.ts";
import { compare } from "./compare.ts";
import { check } from "./check.ts";
import { compose } from "./compose.ts";
import { config } from "./config.ts";
import { init } from "./init.ts";
import { key } from "./key.ts";
import { exportReel } from "./export.ts";
import { logs } from "./logs.ts";
import { notes } from "./notes.ts";
import { resume } from "./resume.ts";
import { clean, runs } from "./runs.ts";
import { studio } from "./studio.ts";
import { verify } from "./verify.ts";
import { voice } from "./voice.ts";
import { wait, watch } from "./watch.ts";

export const COMMANDS: Readonly<Record<string, Command>> = { init, compose, check, runs, watch, wait, logs, cancel, resume, clean, notes, export: exportReel, studio, config, key, voice, verify, compare };
