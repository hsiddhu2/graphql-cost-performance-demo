# HTTP API (cheaper than REST API, ~71% cost saving)
resource "aws_apigatewayv2_api" "graphql" {
  name          = "${var.project_name}-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_headers = ["content-type", "x-amz-date", "authorization"]
    allow_methods = ["POST", "OPTIONS"]
    allow_origins = ["*"]
    max_age       = 300
  }
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.graphql.id
  name        = "$default"
  auto_deploy = true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.api_access.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      sourceIp       = "$context.identity.sourceIp"
      requestTime    = "$context.requestTime"
      protocol       = "$context.protocol"
      httpMethod     = "$context.httpMethod"
      resourcePath   = "$context.resourcePath"
      routeKey       = "$context.routeKey"
      status         = "$context.status"
      responseLength = "$context.responseLength"
      integrationLatency = "$context.integrationLatency"
      responseLatency    = "$context.responseLatency"
    })
  }
}

resource "aws_cloudwatch_log_group" "api_access" {
  name              = "/aws/apigateway/${var.project_name}"
  retention_in_days = 7
}

# ---- Naive Lambda route ----
resource "aws_apigatewayv2_integration" "naive" {
  api_id                 = aws_apigatewayv2_api.graphql.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.naive.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "naive" {
  api_id    = aws_apigatewayv2_api.graphql.id
  route_key = "POST /naive"
  target    = "integrations/${aws_apigatewayv2_integration.naive.id}"
}

resource "aws_lambda_permission" "naive" {
  statement_id  = "AllowAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.naive.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.graphql.execution_arn}/*/*"
}

# ---- DataLoader Lambda route ----
resource "aws_apigatewayv2_integration" "dataloader" {
  api_id                 = aws_apigatewayv2_api.graphql.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.dataloader.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "dataloader" {
  api_id    = aws_apigatewayv2_api.graphql.id
  route_key = "POST /dataloader"
  target    = "integrations/${aws_apigatewayv2_integration.dataloader.id}"
}

resource "aws_lambda_permission" "dataloader" {
  statement_id  = "AllowAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.dataloader.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.graphql.execution_arn}/*/*"
}

# ---- Unbounded Lambda route ----
resource "aws_apigatewayv2_integration" "unbounded" {
  api_id                 = aws_apigatewayv2_api.graphql.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.unbounded.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "unbounded" {
  api_id    = aws_apigatewayv2_api.graphql.id
  route_key = "POST /unbounded"
  target    = "integrations/${aws_apigatewayv2_integration.unbounded.id}"
}

resource "aws_lambda_permission" "unbounded" {
  statement_id  = "AllowAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.unbounded.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.graphql.execution_arn}/*/*"
}

# ---- Optimized Lambda route ----
resource "aws_apigatewayv2_integration" "optimized" {
  api_id                 = aws_apigatewayv2_api.graphql.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.optimized.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "optimized" {
  api_id    = aws_apigatewayv2_api.graphql.id
  route_key = "POST /optimized"
  target    = "integrations/${aws_apigatewayv2_integration.optimized.id}"
}

resource "aws_lambda_permission" "optimized" {
  statement_id  = "AllowAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.optimized.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.graphql.execution_arn}/*/*"
}
