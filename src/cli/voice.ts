// `flow-reel voice start|stop|status`: the local voice's server by hand (GH-112 decision 002). A run starts it by itself
// when it needs it, and it stops by itself after 30 minutes without a request.
import { detectEngine, packageVersion } from "../host/engine.ts";
import { startVoiceServer, stopVoiceServer, voiceServerStatus } from "../host/voice-server.ts";
import { type Command, EXIT, UsageError, parse } from "./command.ts";

export const voice: Command = {
  summary: "start, stop or check the local voice's server",
  usage: "flow-reel voice start|stop|status [--json]",
  async run(args) {
    const { positionals: [action], flags } = parse(args, { json: "switch" }, { min: 1, max: 1 });
    const engine = detectEngine();
    const say = (message: string) => console.error(message);
    switch (action) {
      case "start": {
        const url = await startVoiceServer(engine, packageVersion(), say);
        console.log(flags.json ? JSON.stringify({ running: true, url }) : `the voice server is ready at ${url}`);
        return EXIT.ok;
      }
      case "stop": {
        const stopped = await stopVoiceServer(engine);
        console.log(flags.json ? JSON.stringify({ stopped }) : stopped ? "the voice server is stopped" : "the voice server wasn't running");
        return EXIT.ok;
      }
      case "status": {
        const status = await voiceServerStatus(engine);
        if (flags.json) console.log(JSON.stringify(status));
        else if (!status.running) console.log("the voice server isn't running; a compose with the local voice starts it");
        else console.log(`the voice server of flow-reel ${status.version} is ${status.ready ? "ready" : "loading its model"} at ${status.url}`);
        return EXIT.ok;
      }
      default:
        throw new UsageError(`unknown action ${JSON.stringify(action)}: start, stop or status`);
    }
  },
};
