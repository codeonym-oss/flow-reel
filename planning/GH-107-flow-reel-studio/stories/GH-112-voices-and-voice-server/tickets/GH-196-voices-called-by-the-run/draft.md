# Voices called by the run

**Problem:** the voice phase runs in the composer container with the API key in its environment, next to the browser
that runs the script. A voice at `localhost` can't be reached, since that is the container itself.

**Change** (story decision 001): the run's process, on the host, asks the voice for each comment no earlier clip covers
and saves each answer as it came. The composer container then converts and measures them offline and writes
`voice.json`, as today. The runner's container gets no key, and a voice at `localhost` works. Keys are still read from
the variable `apiKeyEnv` names, until GH-111.

**For the ticket pass:** where the answers are kept in the run's folder; how a resume keeps the ones already saved;
how the local voice runs until the voice server replaces it.

**Done when:** a reel composes with a cloud voice and with an OpenAI-compatible server on `localhost`; no container of
the run has the key in its environment; a run stopped while voicing resumes without asking again for the clips it had.
