-- DB の接続が、いま何をしているか。自分の接続は除く
SELECT state, wait_event_type, wait_event, count(*)
FROM pg_stat_activity
WHERE datname = 'shop' AND pid <> pg_backend_pid()
GROUP BY state, wait_event_type, wait_event
ORDER BY count(*) DESC;
