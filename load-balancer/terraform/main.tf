# ALB の振り分け先の設定。fmt と validate まで。AWS には作っていない
terraform {
  required_version = ">= 1.17"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "vpc_id" {
  type = string
}

resource "aws_lb_target_group" "app" {
  name        = "shop-app"
  port        = 8080
  protocol    = "HTTP"
  target_type = "ip" # Fargate のタスクは IP で登録する
  vpc_id      = var.vpc_id

  # 外すと決めた台で、処理中が終わるのを待つ秒数（初期値は300）
  # 一番長い処理でも数秒という想定で、余裕を持たせて20
  deregistration_delay = 20

  health_check {
    path                = "/healthz" # DB は見ないパス
    interval            = 10         # 秒（初期値は30）
    timeout             = 5
    healthy_threshold   = 2 # 連続で2回成功したら戻す（初期値は5）
    unhealthy_threshold = 2 # 連続で2回失敗したら外す
    matcher             = "200"
  }
}
