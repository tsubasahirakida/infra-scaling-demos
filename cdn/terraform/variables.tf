variable "static_bucket_name" {
  type    = string
  default = "shop-static-123456789012"
}

variable "api_domain_name" {
  type        = string
  default     = "api-origin.example.com"
  description = "ロードバランサーに向けた名前（HTTPS の証明書が要る）"
}
