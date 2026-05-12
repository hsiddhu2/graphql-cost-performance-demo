locals {
  cw_region = var.aws_region
  pn        = var.project_name
}

resource "aws_cloudwatch_dashboard" "demo" {
  dashboard_name = "${var.project_name}-demo"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "Lambda Duration P99: Naive vs DataLoader (ms)"
          period  = 60
          stat    = "p99"
          view    = "timeSeries"
          metrics = [
            ["AWS/Lambda", "Duration", "FunctionName", "${local.pn}-naive"],
            ["AWS/Lambda", "Duration", "FunctionName", "${local.pn}-dataloader"],
            ["AWS/Lambda", "Duration", "FunctionName", "${local.pn}-optimized"],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "DynamoDB Consumed RCU"
          period  = 60
          stat    = "Sum"
          view    = "timeSeries"
          metrics = [
            ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "${local.pn}-books"],
            ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "${local.pn}-authors"],
            ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "${local.pn}-loans"],
            ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "${local.pn}-patrons"],
            ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", "${local.pn}-reviews"],
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "Lambda Concurrent Executions"
          period  = 60
          stat    = "Maximum"
          view    = "timeSeries"
          metrics = [
            ["AWS/Lambda", "ConcurrentExecutions", "FunctionName", "${local.pn}-naive"],
            ["AWS/Lambda", "ConcurrentExecutions", "FunctionName", "${local.pn}-dataloader"],
            ["AWS/Lambda", "ConcurrentExecutions", "FunctionName", "${local.pn}-optimized"],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "Lambda Errors"
          period  = 60
          stat    = "Sum"
          view    = "timeSeries"
          metrics = [
            ["AWS/Lambda", "Errors", "FunctionName", "${local.pn}-naive"],
            ["AWS/Lambda", "Errors", "FunctionName", "${local.pn}-unbounded"],
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 12
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "Lambda Init Duration (Cold Starts)"
          period  = 60
          stat    = "p99"
          view    = "timeSeries"
          metrics = [
            ["AWS/Lambda", "InitDuration", "FunctionName", "${local.pn}-naive"],
            ["AWS/Lambda", "InitDuration", "FunctionName", "${local.pn}-dataloader"],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 12
        width  = 12
        height = 6
        properties = {
          region  = local.cw_region
          title   = "DynamoDB Throttled Requests"
          period  = 60
          stat    = "Sum"
          view    = "timeSeries"
          metrics = [
            ["AWS/DynamoDB", "ThrottledRequests", "TableName", "${local.pn}-books"],
            ["AWS/DynamoDB", "ThrottledRequests", "TableName", "${local.pn}-loans"],
          ]
        }
      },
    ]
  })
}

resource "aws_cloudwatch_metric_alarm" "naive_high_duration" {
  alarm_name          = "${var.project_name}-naive-high-duration"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Duration"
  namespace           = "AWS/Lambda"
  period              = 60
  extended_statistic  = "p99"
  threshold           = 10000
  alarm_description   = "Naive resolver approaching timeout - N+1 at scale"

  dimensions = {
    FunctionName = aws_lambda_function.naive.function_name
  }
}
