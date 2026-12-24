#!/bin/sh
# os.availableParallelism() が、Docker の CPU の指定ごとに何を返すかを確かめる
for option in "" "--cpus 0.5" "--cpus 1" "--cpus 2" "--cpus 2.5" "--cpuset-cpus 1" "--cpuset-cpus 1,2" "--cpus 1 --cpuset-cpus 1,2"; do
  printf '%-28s ' "${option:-(指定なし)}"
  # shellcheck disable=SC2086
  docker run --rm $option node:26.15.1-slim node -p \
    "const os = require('node:os'); 'availableParallelism=' + os.availableParallelism() + ' cpus().length=' + os.cpus().length"
done
