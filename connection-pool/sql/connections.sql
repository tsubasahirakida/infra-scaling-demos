-- アプリ（または PgBouncer）が DB に開いている接続を、状態ごとに数える
SELECT state, count(*)
FROM pg_stat_activity
WHERE usename = 'shop_app'
GROUP BY state
ORDER BY state;
