-- 実行した回数と、1回の平均時間（ミリ秒）。ランキングと一覧の SQL だけ
SELECT CASE WHEN query LIKE '%order_items%' THEN 'ranking' ELSE 'list' END,
       calls,
       round(mean_exec_time::numeric, 2)
FROM pg_stat_statements
WHERE query LIKE 'SELECT%'
  AND (query LIKE '%FROM order_items%' OR query LIKE '%WHERE category%')
ORDER BY 1;
