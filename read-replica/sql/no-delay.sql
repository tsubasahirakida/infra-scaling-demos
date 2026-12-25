-- レプリカで実行する。遅れを元に戻す
ALTER SYSTEM RESET recovery_min_apply_delay;
SELECT pg_reload_conf();
