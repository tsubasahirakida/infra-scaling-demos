-- 注文履歴の API が出した SQL の回数。直前に pg_stat_statements_reset() する
SELECT calls, left(regexp_replace(query, '\s+', ' ', 'g'), 50) AS query
FROM pg_stat_statements
WHERE query LIKE '%FROM order%'
ORDER BY calls;
