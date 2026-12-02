# No voice: a silent reel with captions

**Problem:** a workspace with no voice set uses the local voice, which now needs the voice server.

**Change** (story decision 003): with no voice in the config, a compose makes a silent reel with captions and says how
to add a voice. The migration guide covers 0.7's built-in voice and its two images, including for CI.

**For the ticket pass:** what the reel's transcript says when nothing is voiced; how the studio shows it.

**Done when:** a workspace without a voice composes a silent reel with captions and the message; the migration guide is
in the docs.
