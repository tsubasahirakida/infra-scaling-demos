# 何度やっても処理できないメッセージの移し先（DLQ）
resource "aws_sqs_queue" "mail_dead" {
  name = "shop-mail-dead"
  # 調べる時間を取れるように、最長の14日残す
  message_retention_seconds = 1209600
}

resource "aws_sqs_queue" "mail" {
  name = "shop-mail"
  # 受け取ったメッセージを、ほかのワーカーに見せない時間（秒）。
  # 処理にかかる時間より長くする
  visibility_timeout_seconds = 60
  # メッセージがなければ、最大20秒待ってから返す（ロングポーリング）
  receive_wait_time_seconds = 20

  # 5回受け取られても削除されなければ、DLQ に移す
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.mail_dead.arn
    maxReceiveCount     = 5
  })
}

# 一番古いメッセージが5分より長く待っていたら知らせる
resource "aws_cloudwatch_metric_alarm" "mail_age" {
  alarm_name          = "shop-mail-age"
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateAgeOfOldestMessage"
  dimensions          = { QueueName = aws_sqs_queue.mail.name }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 3
  threshold           = 300
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [var.alarm_topic_arn]
}

# DLQ に1件でも入ったら知らせる。見る人がいなければ、分けた意味がない
resource "aws_cloudwatch_metric_alarm" "mail_dead" {
  alarm_name          = "shop-mail-dead"
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  dimensions          = { QueueName = aws_sqs_queue.mail_dead.name }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [var.alarm_topic_arn]
}
