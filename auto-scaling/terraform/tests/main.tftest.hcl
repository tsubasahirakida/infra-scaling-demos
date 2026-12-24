# AWS につながない。プロバイダを偽物に差し替えて、値だけを確かめる
mock_provider "aws" {}

run "defaults" {
  command = plan

  assert {
    condition     = aws_appautoscaling_target.app.max_capacity == 9
    error_message = "接続 (100 - 10) 本を 1台あたり 5 × 2 本で割ると、9台"
  }

  assert {
    condition     = aws_appautoscaling_target.app.min_capacity == 2
    error_message = "最小は2台"
  }

  assert {
    condition = (
      aws_appautoscaling_policy.cpu.target_tracking_scaling_policy_configuration[0].scale_in_cooldown >
      aws_appautoscaling_policy.cpu.target_tracking_scaling_policy_configuration[0].scale_out_cooldown
    )
    error_message = "減らすほうをゆっくりにする"
  }

  assert {
    condition     = aws_appautoscaling_scheduled_action.after_lunch.scalable_target_action[0].min_capacity == "2"
    error_message = "昼の後は、最小を元に戻す"
  }
}

run "too_big_pool" {
  command = plan

  variables {
    pool_max = 50
  }

  # 最大の台数が0になり、最小の2台を下回るので失敗する
  expect_failures = [aws_appautoscaling_target.app]
}
