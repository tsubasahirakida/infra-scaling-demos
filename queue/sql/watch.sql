-- 1秒ごとに95回数える。出力の列：経過秒｜待っている件数｜一番古い仕事の秒数｜終わった件数
SELECT extract(epoch FROM clock_timestamp()),
       count(*) FILTER (WHERE status = 'ready'),
       coalesce(extract(epoch FROM clock_timestamp() - min(created_at) FILTER (WHERE status = 'ready')), 0),
       count(*) FILTER (WHERE status = 'done')
FROM jobs
\watch interval=1 count=95
