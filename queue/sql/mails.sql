-- 注文ごとの、メールの数と、仕事を取り出した回数
SELECT j.order_id, j.attempts, j.status, count(m.id) AS mails
FROM jobs AS j
LEFT JOIN mails AS m ON m.order_id = j.order_id
GROUP BY j.order_id, j.attempts, j.status
ORDER BY j.order_id;
