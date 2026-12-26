#!/usr/bin/env bash
# Focus Tomato 的 wf 门禁：语法检查 + 全部自动化测试。
# 任何一步非零退出，整道门禁即失败。
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Focus Tomato gate =="
echo "-- syntax --"
node --check server.mjs
node --check src/timer.js
node --check src/app.js

echo "-- npm test --"
npm test

echo "== gate passed =="
