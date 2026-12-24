variable "settings" {
  type = object({
    azs           = list(string)
    single_az     = bool
    tasks         = number
    cpu           = number
    memory        = number
    db_class      = string
    db_storage_gb = number
    db_multi_az   = bool
    read_replicas = number
    cache_nodes   = number
    cache_type    = string
    queue_enabled = bool
  })
}
