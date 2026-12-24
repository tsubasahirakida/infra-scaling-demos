variable "size" {
  type        = string
  default     = "small"
  description = "構成の大きさ。small、small_2az、medium、large"

  validation {
    condition     = contains(["small", "small_2az", "medium", "large"], var.size)
    error_message = "small、small_2az、medium、large のどれかを指定してください。"
  }
}
