#!/bin/sh
# primary の初期化のときに1回だけ動く。レプリカが使うユーザーと、接続の許可を作る
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c "CREATE ROLE replicator REPLICATION LOGIN PASSWORD 'replicator'" # 手元のデモ専用
echo 'host replication replicator all scram-sha-256' >> "$PGDATA/pg_hba.conf"
