#!/bin/sh
cd -P "$(dirname "$0")" || exit 1
if [ ! -f ./server/launch.sh ]; then
  echo "Extract the whole Stacker ZIP first. 请先完整解压 Stacker 压缩包。"
  exit 1
fi
exec /bin/sh ./server/launch.sh start
