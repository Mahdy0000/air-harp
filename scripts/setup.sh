#!/usr/bin/env bash
# Fetch MediaPipe Tasks Vision (npm) and the official hand landmarker model into ./vendor.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vendor/wasm
tmp=$(mktemp -d)
(cd "$tmp" && npm pack @mediapipe/tasks-vision >/dev/null && tar xzf mediapipe-tasks-vision-*.tgz)
cp "$tmp/package/vision_bundle.mjs" vendor/
cp "$tmp"/package/wasm/* vendor/wasm/
curl -fsSL -o vendor/hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
echo "vendor ready"
