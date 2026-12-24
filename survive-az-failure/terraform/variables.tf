variable "azs" {
  type    = list(string)
  default = ["ap-northeast-1a", "ap-northeast-1c"]

  validation {
    condition     = length(distinct(var.azs)) >= 2
    error_message = "AZ は2つ以上指定してください。"
  }
}

# ピークをさばくのに要る台数（計測した1台の限界から出す）
variable "required_tasks" {
  type    = number
  default = 1

  validation {
    condition     = var.required_tasks >= 1
    error_message = "1以上にしてください。"
  }
}

# DB の接続の上限から決める最大の台数（第10章）
variable "max_capacity" {
  type    = number
  default = 9
}
