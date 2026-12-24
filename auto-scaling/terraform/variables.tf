variable "cluster_name" {
  type    = string
  default = "shop"
}

variable "task_definition_arn" {
  type    = string
  default = "arn:aws:ecs:ap-northeast-1:123456789012:task-definition/shop-app:1"
}

variable "min_capacity" {
  type        = number
  default     = 2
  description = "最小の台数。1台だと、壊れたときと入れ替えのときに止まる"
}

variable "cpu_target" {
  type        = number
  default     = 50
  description = "目標の CPU 使用率（%）"
}

# 最大の台数は、DB が受け付けられる接続の数から逆算する（第9章）
variable "db_max_connections" {
  type    = number
  default = 100
}

variable "db_reserved_connections" {
  type        = number
  default     = 10
  description = "管理者用の3本に、手作業、監視、定期実行の分を足した数"
}

variable "processes_per_task" {
  type    = number
  default = 1
}

variable "pool_max" {
  type        = number
  default     = 5
  description = "1プロセスのプールの上限"
}

variable "deploy_factor" {
  type        = number
  default     = 2
  description = "入れ替え中に、同時に動く台が何倍になるか"
}
