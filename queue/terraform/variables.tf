variable "alarm_topic_arn" {
  description = "アラームを知らせる SNS トピックの ARN"
  type        = string
  default     = "arn:aws:sns:ap-northeast-1:123456789012:shop-alerts"
}
