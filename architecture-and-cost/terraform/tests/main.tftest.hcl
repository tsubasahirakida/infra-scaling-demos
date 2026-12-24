# AWS につながない。プロバイダを偽物に差し替えて、値だけを確かめる
mock_provider "aws" {}

run "small" {
  command = plan

  assert {
    condition     = output.summary.tasks == 1 && !output.summary.db_multi_az && output.summary.app_azs == 1
    error_message = "小はアプリ1台、DB の予備なし"
  }

  assert {
    condition     = output.summary.cache_nodes == 0 && output.summary.queues == 0
    error_message = "小はキャッシュもキューもなし"
  }
}

run "small_2az" {
  command = plan

  variables {
    size = "small_2az"
  }

  assert {
    condition     = output.summary.tasks == 2 && output.summary.app_azs == 2 && output.summary.db_multi_az
    error_message = "小の大きさのまま、2つの AZ と Multi-AZ"
  }
}

run "medium" {
  command = plan

  variables {
    size = "medium"
  }

  assert {
    condition     = output.summary.tasks == 2 && output.summary.subnets == 2 && output.summary.db_multi_az
    error_message = "中はアプリ2台、2つの AZ、DB は Multi-AZ"
  }
}

run "large" {
  command = plan

  variables {
    size = "large"
  }

  assert {
    condition     = output.summary.tasks == 6 && output.summary.subnets == 3 && output.summary.read_replicas == 2
    error_message = "大はアプリ6台、3つの AZ、レプリカ2台"
  }
}

run "unknown_size" {
  command = plan

  variables {
    size = "huge"
  }

  expect_failures = [var.size]
}
