# 4つの構成は、同じモジュールの値の違い
locals {
  sizes = {
    small = {
      # ALB と DB のサブネットグループには2つの AZ が要るので、サブネットは2つ作る。
      # アプリと DB は single_az で1つ目の AZ にそろえる
      azs           = ["ap-northeast-1a", "ap-northeast-1c"]
      single_az     = true
      tasks         = 1
      cpu           = 512
      memory        = 1024
      db_class      = "db.t4g.micro"
      db_storage_gb = 20
      db_multi_az   = false
      read_replicas = 0
      cache_nodes   = 0
      cache_type    = "cache.t4g.micro"
      queue_enabled = false
    }
    small_2az = {
      azs           = ["ap-northeast-1a", "ap-northeast-1c"]
      single_az     = false
      tasks         = 2
      cpu           = 512
      memory        = 1024
      db_class      = "db.t4g.micro"
      db_storage_gb = 20
      db_multi_az   = true
      read_replicas = 0
      cache_nodes   = 0
      cache_type    = "cache.t4g.micro"
      queue_enabled = false
    }
    medium = {
      azs           = ["ap-northeast-1a", "ap-northeast-1c"]
      single_az     = false
      tasks         = 2
      cpu           = 512
      memory        = 1024
      db_class      = "db.t4g.medium"
      db_storage_gb = 50
      db_multi_az   = true
      read_replicas = 0
      cache_nodes   = 2
      cache_type    = "cache.t4g.micro"
      queue_enabled = true
    }
    large = {
      azs           = ["ap-northeast-1a", "ap-northeast-1c", "ap-northeast-1d"]
      single_az     = false
      tasks         = 6
      cpu           = 1024
      memory        = 2048
      db_class      = "db.r8g.large"
      db_storage_gb = 100
      db_multi_az   = true
      read_replicas = 2
      cache_nodes   = 2
      cache_type    = "cache.t4g.small"
      queue_enabled = true
    }
  }
}

module "shop" {
  source   = "./modules/shop"
  settings = local.sizes[var.size]
}

output "summary" {
  value = module.shop.summary
}
