# VPC のルート、ALB、NAT Gateway、CDN、タスク定義、RDS Proxy は省いている
resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_subnet" "private" {
  for_each = { for i, az in var.settings.azs : az => i }

  vpc_id            = aws_vpc.main.id
  availability_zone = each.key
  cidr_block        = cidrsubnet(aws_vpc.main.cidr_block, 8, each.value + 10)
}

# single_az なら、アプリは1つ目の AZ だけに置く
locals {
  app_azs = var.settings.single_az ? slice(var.settings.azs, 0, 1) : var.settings.azs
}

resource "aws_ecs_service" "app" {
  name            = "shop-app"
  cluster         = "arn:aws:ecs:ap-northeast-1:123456789012:cluster/shop"
  task_definition = "arn:aws:ecs:ap-northeast-1:123456789012:task-definition/shop-app:1"
  launch_type     = "FARGATE"
  desired_count   = var.settings.tasks

  network_configuration {
    subnets = [for az in local.app_azs : aws_subnet.private[az].id]
  }

  # 台数を自動で増減する設定は第10章。最小を tasks にする
  lifecycle {
    ignore_changes = [desired_count]
  }
}

resource "aws_db_subnet_group" "main" {
  name       = "shop-db"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

resource "aws_db_instance" "main" {
  identifier                  = "shop-db"
  engine                      = "postgres"
  instance_class              = var.settings.db_class
  allocated_storage           = var.settings.db_storage_gb
  storage_type                = "gp3"
  storage_encrypted           = true
  username                    = "shop"
  manage_master_user_password = true
  db_subnet_group_name        = aws_db_subnet_group.main.name
  multi_az                    = var.settings.db_multi_az
  # single_az なら、DB もアプリと同じ AZ に置く
  availability_zone         = var.settings.single_az ? var.settings.azs[0] : null
  backup_retention_period   = 7
  skip_final_snapshot       = false
  final_snapshot_identifier = "shop-db-final"
}

resource "aws_db_instance" "replica" {
  count = var.settings.read_replicas

  identifier          = "shop-db-replica-${count.index}"
  replicate_source_db = aws_db_instance.main.identifier
  instance_class      = var.settings.db_class
  # 2台を別の AZ に置く（2つ目と3つ目）
  availability_zone   = var.settings.azs[count.index + 1]
  skip_final_snapshot = true
}

resource "aws_elasticache_subnet_group" "main" {
  count = var.settings.cache_nodes > 0 ? 1 : 0

  name       = "shop-cache"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

resource "aws_elasticache_replication_group" "main" {
  count = var.settings.cache_nodes > 0 ? 1 : 0

  replication_group_id       = "shop-cache"
  description                = "shop cache"
  engine                     = "valkey"
  node_type                  = var.settings.cache_type
  num_cache_clusters         = var.settings.cache_nodes
  automatic_failover_enabled = var.settings.cache_nodes > 1
  multi_az_enabled           = var.settings.cache_nodes > 1
  subnet_group_name          = aws_elasticache_subnet_group.main[0].name
}

resource "aws_sqs_queue" "jobs" {
  count = var.settings.queue_enabled ? 1 : 0

  name = "shop-jobs"
}

output "summary" {
  value = {
    tasks         = aws_ecs_service.app.desired_count
    app_azs       = length(local.app_azs)
    subnets       = length(aws_subnet.private)
    db_multi_az   = aws_db_instance.main.multi_az
    read_replicas = length(aws_db_instance.replica)
    cache_nodes   = sum(concat([0], [for c in aws_elasticache_replication_group.main : c.num_cache_clusters]))
    queues        = length(aws_sqs_queue.jobs)
  }
}
