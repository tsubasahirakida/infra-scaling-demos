-- primary で実行する。レプリカがどこまで反映したか
SELECT state,
       sync_state,
       replay_lag,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS behind_bytes
FROM pg_stat_replication;
