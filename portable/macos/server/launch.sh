#!/bin/sh
set -eu
# Prefer native Apple Silicon even when Terminal itself is running under Rosetta.
if [ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then
  arch=arm64
else
  case "$(/usr/bin/uname -m)" in
    arm64) arch=arm64 ;;
    x86_64) arch=x64 ;;
    *) echo "Stacker needs Apple Silicon or Intel x86_64."; exit 1 ;;
  esac
fi
node="./runtime/darwin-$arch/bin/node"
if [ ! -x "$node" ] || [ ! -f ./server/server.mjs ] || [ ! -f ./VERSION.json ]; then
  echo "Use Finder to extract the complete ZIP again. Keep all files together."
  echo "请用 Finder 重新完整解压 ZIP，保留整个文件夹。"
  exit 1
fi
unset NODE_OPTIONS NODE_PATH
if ! "$node" ./server/server.mjs "$1"; then
  echo "See README_FIRST.txt for security prompts or port 8159 conflicts."
  echo "安全提示或端口冲突的处理方法见 README_FIRST.txt。"
  exit 1
fi
