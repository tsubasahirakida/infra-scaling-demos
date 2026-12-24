# AWS につながない。プロバイダを偽物に差し替えて、値だけを確かめる
mock_provider "aws" {}

run "cache_settings" {
  command = plan

  assert {
    condition     = aws_cloudfront_cache_policy.public_api.min_ttl == 0
    error_message = "API の最小 TTL は0。0より大きいと private も覚える"
  }

  assert {
    condition     = aws_cloudfront_cache_policy.public_api.default_ttl == 0
    error_message = "Cache-Control がない応答は覚えない"
  }

  assert {
    condition     = aws_cloudfront_cache_policy.public_api.parameters_in_cache_key_and_forwarded_to_origin[0].cookies_config[0].cookie_behavior == "none"
    error_message = "公開の API のキーに Cookie を入れない"
  }

  assert {
    condition     = aws_cloudfront_cache_policy.static.default_ttl == 0
    error_message = "期限は、ファイルの Cache-Control で決める"
  }
}

run "behaviors" {
  command = apply

  assert {
    condition     = aws_cloudfront_distribution.shop.ordered_cache_behavior[0].path_pattern == "/api/products"
    error_message = "公開の一覧は、/api/* より先に書く"
  }

  assert {
    condition     = aws_cloudfront_distribution.shop.ordered_cache_behavior[0].origin_request_policy_id == null
    error_message = "公開の API に、オリジンリクエストポリシーを付けない（Cookie を送らない）"
  }

  assert {
    condition     = aws_cloudfront_distribution.shop.ordered_cache_behavior[1].cache_policy_id == data.aws_cloudfront_cache_policy.disabled.id
    error_message = "それ以外の API はキャッシュしない"
  }
}
