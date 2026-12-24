locals {
  # 最大の台数 = アプリが使える接続 ÷（1台の接続 × 入れ替え中の倍率）
  max_capacity = floor(
    (var.db_max_connections - var.db_reserved_connections) /
    (var.processes_per_task * var.pool_max * var.deploy_factor)
  )
}

resource "aws_ecs_service" "app" {
  name            = "shop-app"
  cluster         = "arn:aws:ecs:ap-northeast-1:123456789012:cluster/${var.cluster_name}"
  task_definition = var.task_definition_arn
  launch_type     = "FARGATE"
  desired_count   = var.min_capacity

  # ネットワークとロードバランサーの設定は省略（第8章）

  lifecycle {
    # 台数はオートスケールが変える。apply のたびに戻さない
    ignore_changes = [desired_count]
  }
}

resource "aws_appautoscaling_target" "app" {
  service_namespace  = "ecs"
  resource_id        = "service/${var.cluster_name}/${aws_ecs_service.app.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  min_capacity       = var.min_capacity
  max_capacity       = local.max_capacity

  lifecycle {
    precondition {
      condition     = local.max_capacity >= var.min_capacity
      error_message = "DB の接続の上限から計算した最大の台数が、最小の台数より少ないです。"
    }
  }
}

# 目標追従：CPU の使用率が目標になるように、台数を増減する
resource "aws_appautoscaling_policy" "cpu" {
  name               = "cpu-target"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = aws_appautoscaling_target.app.service_namespace
  resource_id        = aws_appautoscaling_target.app.resource_id
  scalable_dimension = aws_appautoscaling_target.app.scalable_dimension

  target_tracking_scaling_policy_configuration {
    target_value = var.cpu_target

    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }

    # 増やすのは速く、減らすのはゆっくり
    scale_out_cooldown = 60
    scale_in_cooldown  = 300
  }
}

# 予定：昼の混雑の前に最小の台数を上げ、終わったら戻す
resource "aws_appautoscaling_scheduled_action" "before_lunch" {
  name               = "before-lunch"
  service_namespace  = aws_appautoscaling_target.app.service_namespace
  resource_id        = aws_appautoscaling_target.app.resource_id
  scalable_dimension = aws_appautoscaling_target.app.scalable_dimension
  schedule           = "cron(45 11 * * ? *)"
  timezone           = "Asia/Tokyo"

  scalable_target_action {
    min_capacity = min(6, local.max_capacity)
    max_capacity = local.max_capacity
  }
}

resource "aws_appautoscaling_scheduled_action" "after_lunch" {
  name               = "after-lunch"
  service_namespace  = aws_appautoscaling_target.app.service_namespace
  resource_id        = aws_appautoscaling_target.app.resource_id
  scalable_dimension = aws_appautoscaling_target.app.scalable_dimension
  schedule           = "cron(30 13 * * ? *)"
  timezone           = "Asia/Tokyo"

  # 戻す予定を作らないと、上げた最小の台数はそのまま残る
  scalable_target_action {
    min_capacity = var.min_capacity
    max_capacity = local.max_capacity
  }
}
