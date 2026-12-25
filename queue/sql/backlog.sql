-- 終わっていない仕事の件数と、一番古い仕事を待たせている秒数
SELECT count(*) AS waiting,
       coalesce(round(extract(epoch FROM now() - min(created_at)), 1), 0) AS oldest_seconds
FROM jobs
WHERE status = 'ready';
