# 静的ファイル用。期限は、S3 に置くときに付ける Cache-Control で決める
resource "aws_cloudfront_cache_policy" "static" {
  name    = "shop-static"
  min_ttl = 0
  # Cache-Control を付け忘れたファイルは覚えない
  default_ttl = 0
  max_ttl     = 31536000

  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true
  }
}

# 公開の API 用。期限はアプリの Cache-Control に任せる
resource "aws_cloudfront_cache_policy" "public_api" {
  name = "shop-public-api"

  # 0 より大きくすると、private や no-store の応答も覚えてしまう
  min_ttl = 0
  # Cache-Control がない応答は覚えない
  default_ttl = 0
  # アプリが長い期限を付けても、60秒で打ち切る
  max_ttl = 60

  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      # 応答を変えるクエリだけをキーに入れる
      query_string_behavior = "whitelist"
      query_strings {
        items = ["category"]
      }
    }
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true
  }
}

# AWS が用意しているポリシー
data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer_except_host" {
  name = "Managed-AllViewerExceptHostHeader"
}
