-- レプリカで実行する。コミットの反映を、わざと2秒遅らせる（デモ用。ふだんは付けない）
ALTER SYSTEM SET recovery_min_apply_delay = '2s';
SELECT pg_reload_conf();
