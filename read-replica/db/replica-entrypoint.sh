#!/bin/sh
# データがなければ、primary の中身を丸ごと写す。-R は、レプリカとして起動する設定も書く
set -e
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  mkdir -p "$PGDATA"
  chown postgres:postgres "$PGDATA"
  chmod 700 "$PGDATA"
  gosu postgres pg_basebackup -h primary -U replicator -D "$PGDATA" -R -X stream -c fast
fi
exec docker-entrypoint.sh "$@"
