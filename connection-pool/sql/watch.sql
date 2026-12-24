-- アプリ（または PgBouncer）が開いている接続を、1秒ごとに42回数える。
-- 出力の列：全部｜SQL の実行中｜トランザクションの中で待機｜使っていない
SELECT count(*),
       count(*) FILTER (WHERE state = 'active'),
       count(*) FILTER (WHERE state LIKE 'idle in transaction%'),
       count(*) FILTER (WHERE state = 'idle')
FROM pg_stat_activity
WHERE usename = 'shop_app'
\watch interval=1 count=42
