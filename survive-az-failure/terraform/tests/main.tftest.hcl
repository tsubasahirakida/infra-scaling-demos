# AWS につながない。プロバイダを偽物に差し替えて、値だけを確かめる
mock_provider "aws" {}

run "defaults" {
  command = plan

  assert {
    condition     = length(aws_subnet.private) >= 2
    error_message = "AZ は2つ以上"
  }

  assert {
    condition     = aws_appautoscaling_target.app.min_capacity >= 2
    error_message = "最小は2台"
  }

  assert {
    condition     = aws_db_instance.main.multi_az
    error_message = "DB は Multi-AZ"
  }

  assert {
    condition     = aws_elasticache_replication_group.main.multi_az_enabled
    error_message = "キャッシュも Multi-AZ"
  }
}

run "three_tasks_in_two_azs" {
  command = plan

  variables {
    required_tasks = 3
  }

  assert {
    condition     = aws_appautoscaling_target.app.min_capacity == 6
    error_message = "3台必要で2つの AZ なら6台"
  }
}

run "three_tasks_in_three_azs" {
  command = plan

  variables {
    azs            = ["ap-northeast-1a", "ap-northeast-1c", "ap-northeast-1d"]
    required_tasks = 3
  }

  assert {
    condition     = aws_appautoscaling_target.app.min_capacity == 5
    error_message = "3台必要で3つの AZ なら5台"
  }
}

run "one_az_is_rejected" {
  command = plan

  variables {
    azs = ["ap-northeast-1a"]
  }

  expect_failures = [var.azs]
}
