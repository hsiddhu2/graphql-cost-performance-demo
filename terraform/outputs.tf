output "api_base_url" {
  description = "Base URL for all GraphQL endpoints"
  value       = aws_apigatewayv2_stage.default.invoke_url
}

output "naive_endpoint" {
  description = "Anti-pattern: naive N+1 resolver"
  value       = "${aws_apigatewayv2_stage.default.invoke_url}/naive"
}

output "dataloader_endpoint" {
  description = "Solution: DataLoader batching"
  value       = "${aws_apigatewayv2_stage.default.invoke_url}/dataloader"
}

output "unbounded_endpoint" {
  description = "Anti-pattern: no depth/complexity limits"
  value       = "${aws_apigatewayv2_stage.default.invoke_url}/unbounded"
}

output "optimized_endpoint" {
  description = "Solution: fully optimized"
  value       = "${aws_apigatewayv2_stage.default.invoke_url}/optimized"
}

output "cloudwatch_dashboard_url" {
  description = "CloudWatch dashboard for experiment screenshots"
  value       = "https://console.aws.amazon.com/cloudwatch/home?region=${var.aws_region}#dashboards:name=${aws_cloudwatch_dashboard.demo.dashboard_name}"
}

output "dynamodb_tables" {
  description = "DynamoDB table names for seed script"
  value = {
    books    = aws_dynamodb_table.books.name
    authors  = aws_dynamodb_table.authors.name
    patrons  = aws_dynamodb_table.patrons.name
    loans    = aws_dynamodb_table.loans.name
    reviews  = aws_dynamodb_table.reviews.name
    sections = aws_dynamodb_table.sections.name
  }
}
