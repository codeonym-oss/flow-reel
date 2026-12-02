# The voice server (GH-112 decision 002): Qwen3-TTS on the CPU, offline, answering OpenAI's speech API on port 8000.
# Pinned by digest (amd64 + arm64 index, 2026-11-28); Ubuntu 24.04's Python 3.12 matches the pinned torch wheels.
FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates python3-venv sox libsndfile1 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/flow-reel
COPY requirements.txt docker/voice/requirements.txt
RUN python3 -m venv /opt/flow-reel/voice-venv \
 && /opt/flow-reel/voice-venv/bin/pip install --no-cache-dir -r docker/voice/requirements.txt
COPY assets.json download.py docker/voice/
RUN /opt/flow-reel/voice-venv/bin/python docker/voice/download.py
COPY server.py docker/voice/

ENV HOME=/tmp HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 TOKENIZERS_PARALLELISM=false PYTHONUNBUFFERED=1
USER ubuntu
EXPOSE 8000
ENTRYPOINT ["/opt/flow-reel/voice-venv/bin/python", "/opt/flow-reel/docker/voice/server.py"]
