# AWS には接続せず、書いた値だけを確かめる
mock_provider "aws" {
  mock_resource "aws_sqs_queue" {
    defaults = {
      arn = "arn:aws:sqs:ap-northeast-1:123456789012:shop-mail"
    }
  }
}

run "queue_settings" {
  command = apply

  assert {
    condition     = jsondecode(aws_sqs_queue.mail.redrive_policy).maxReceiveCount == 5
    error_message = "5回で DLQ に移す"
  }

  assert {
    condition     = aws_sqs_queue.mail_dead.message_retention_seconds == 1209600
    error_message = "DLQ は元のキューより長く残す"
  }
}
