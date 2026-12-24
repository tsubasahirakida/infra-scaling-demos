locals {
  # 1つの AZ が消えても required_tasks 台が残る、最小の台数
  # （= 必要な台数 + 必要な台数 ÷（AZ の数 - 1）の切り上げ）
  az_safe_tasks = var.required_tasks + ceil(var.required_tasks / (length(var.azs) - 1))
  min_capacity  = max(2, local.az_safe_tasks)
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

# AZ ごとに、アプリと DB を置くサブネットを1つずつ
resource "aws_subnet" "private" {
  for_each = { for i, az in var.azs : az => i }

  vpc_id            = aws_vpc.main.id
  availability_zone = each.key
  cidr_block        = cidrsubnet(aws_vpc.main.cidr_block, 8, each.value + 10)
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
}

# VPC 単位の NAT Gateway。タスクのある AZ に自動で広がる（料金は AZ ごと）
resource "aws_nat_gateway" "main" {
  availability_mode = "regional"
  vpc_id            = aws_vpc.main.id

  depends_on = [aws_internet_gateway.main]
}

resource "aws_security_group" "app" {
  name_prefix = "shop-app-"
  vpc_id      = aws_vpc.main.id
}

resource "aws_ecs_service" "app" {
  name            = "shop-app"
  cluster         = "arn:aws:ecs:ap-northeast-1:123456789012:cluster/shop"
  task_definition = "arn:aws:ecs:ap-northeast-1:123456789012:task-definition/shop-app:1"
  launch_type     = "FARGATE"
  desired_count   = local.min_capacity

  # AZ の偏りを直す。新しいサービスでは初期値も ENABLED
  availability_zone_rebalancing = "ENABLED"

  network_configuration {
    subnets         = [for s in aws_subnet.private : s.id]
    security_groups = [aws_security_group.app.id]
  }

  # ロードバランサーの設定は省略（第8章）

  lifecycle {
    ignore_changes = [desired_count]
  }
}

resource "aws_appautoscaling_target" "app" {
  service_namespace  = "ecs"
  resource_id        = "service/shop/${aws_ecs_service.app.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  min_capacity       = local.min_capacity
  max_capacity       = var.max_capacity

  lifecycle {
    precondition {
      condition     = local.min_capacity <= var.max_capacity
      error_message = "AZ が消えても足りる台数が、DB の接続から決めた最大を超えています。"
    }
  }
}

resource "aws_db_subnet_group" "main" {
  name       = "shop-db"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

# Multi-AZ DB instance（予備1台）。予備は読み取りには使えない
resource "aws_db_instance" "main" {
  identifier                  = "shop-db"
  engine                      = "postgres"
  instance_class              = "db.t4g.small"
  allocated_storage           = 20
  storage_encrypted           = true
  username                    = "shop"
  manage_master_user_password = true
  db_subnet_group_name        = aws_db_subnet_group.main.name
  multi_az                    = true
  skip_final_snapshot         = false
  final_snapshot_identifier   = "shop-db-final"
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "shop-cache"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

# キャッシュも1台にしない。予備を別の AZ に置き、自動で切り替える
resource "aws_elasticache_replication_group" "main" {
  replication_group_id       = "shop-cache"
  description                = "shop cache"
  engine                     = "valkey"
  node_type                  = "cache.t4g.micro"
  num_cache_clusters         = 2
  automatic_failover_enabled = true
  multi_az_enabled           = true
  subnet_group_name          = aws_elasticache_subnet_group.main.name
}
