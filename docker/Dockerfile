# The composer image (GH-2 decision 004): Playwright's image, plus a virtual display and ffmpeg. The local voice has its
# own image, docker/voice (GH-112 decision 004).
# Pinned by digest (amd64 + arm64 index, 2026-11-13) so a republished tag can't change the browser or OS layers.
FROM mcr.microsoft.com/playwright:v1.64.1-noble@sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f

# Ubuntu's archive serves only current package versions, so these follow noble-updates (FFmpeg stays 6.1.x). A
# released image is immutable by digest; rebuilding the same version can pick up newer security patches.
RUN apt-get update \
 && apt-get install -y --no-install-recommends xvfb x11-utils xdotool xclip ffmpeg \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/flow-reel

COPY package*.json ./
# npm omits package-lock.json from published tarballs; source builds use the committed lock.
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-fund --no-audit; \
    else npm install --omit=dev --no-fund --no-audit; fi
COPY dist ./dist
COPY docker/sfx ./docker/sfx
COPY docker/fonts ./docker/fonts

ENV FLOW_REEL_IN_CONTAINER=1 HOME=/tmp
USER pwuser
ENTRYPOINT ["node", "/opt/flow-reel/dist/container/main.js"]

