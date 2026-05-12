locals {
  common_env_vars = {
    AWS_NODEJS_CONNECTION_REUSE_ENABLED = "1"
    TABLE_BOOKS                         = aws_dynamodb_table.books.name
    TABLE_AUTHORS                       = aws_dynamodb_table.authors.name
    TABLE_PATRONS                       = aws_dynamodb_table.patrons.name
    TABLE_LOANS                         = aws_dynamodb_table.loans.name
    TABLE_REVIEWS                       = aws_dynamodb_table.reviews.name
    TABLE_SECTIONS                      = aws_dynamodb_table.sections.name
    NODE_ENV                            = "production"
  }
}

# ---------------------------------------------------------------
# ANTI-PATTERN: Naive N+1 resolver (the inefficient librarian)
# ---------------------------------------------------------------
data "archive_file" "naive" {
  type        = "zip"
  source_dir  = "${path.module}/../src/lambda/naive/dist"
  output_path = "${path.module}/../.build/naive.zip"

  depends_on = []
}

resource "aws_lambda_function" "naive" {
  function_name    = "${var.project_name}-naive"
  filename         = data.archive_file.naive.output_path
  source_code_hash = data.archive_file.naive.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs20.x"
  role             = aws_iam_role.lambda_exec.arn
  memory_size      = var.lambda_memory_mb
  timeout          = var.lambda_timeout_sec

  environment {
    variables = local.common_env_vars
  }

  tracing_config {
    mode = "Active" # X-Ray tracing to see every DDB call
  }

  depends_on = [aws_cloudwatch_log_group.naive]
}

resource "aws_cloudwatch_log_group" "naive" {
  name              = "/aws/lambda/${var.project_name}-naive"
  retention_in_days = 7
}

# ---------------------------------------------------------------
# SOLUTION: DataLoader resolver (the efficient librarian)
# ---------------------------------------------------------------
data "archive_file" "dataloader" {
  type        = "zip"
  source_dir  = "${path.module}/../src/lambda/dataloader/dist"
  output_path = "${path.module}/../.build/dataloader.zip"
}

resource "aws_lambda_function" "dataloader" {
  function_name    = "${var.project_name}-dataloader"
  filename         = data.archive_file.dataloader.output_path
  source_code_hash = data.archive_file.dataloader.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs20.x"
  role             = aws_iam_role.lambda_exec.arn
  memory_size      = var.lambda_memory_mb
  timeout          = var.lambda_timeout_sec

  environment {
    variables = local.common_env_vars
  }

  tracing_config {
    mode = "Active"
  }

  depends_on = [aws_cloudwatch_log_group.dataloader]
}

resource "aws_cloudwatch_log_group" "dataloader" {
  name              = "/aws/lambda/${var.project_name}-dataloader"
  retention_in_days = 7
}

# ---------------------------------------------------------------
# ANTI-PATTERN: Unbounded depth/complexity (no guardrails)
# ---------------------------------------------------------------
data "archive_file" "unbounded" {
  type        = "zip"
  source_dir  = "${path.module}/../src/lambda/unbounded/dist"
  output_path = "${path.module}/../.build/unbounded.zip"
}

resource "aws_lambda_function" "unbounded" {
  function_name    = "${var.project_name}-unbounded"
  filename         = data.archive_file.unbounded.output_path
  source_code_hash = data.archive_file.unbounded.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs20.x"
  role             = aws_iam_role.lambda_exec.arn
  memory_size      = var.lambda_memory_mb
  timeout          = var.lambda_timeout_sec

  environment {
    variables = local.common_env_vars
  }

  tracing_config {
    mode = "Active"
  }

  depends_on = [aws_cloudwatch_log_group.unbounded]
}

resource "aws_cloudwatch_log_group" "unbounded" {
  name              = "/aws/lambda/${var.project_name}-unbounded"
  retention_in_days = 7
}

# ---------------------------------------------------------------
# SOLUTION: Fully optimized (DataLoader + depth + complexity + caching)
# ---------------------------------------------------------------
data "archive_file" "optimized" {
  type        = "zip"
  source_dir  = "${path.module}/../src/lambda/optimized/dist"
  output_path = "${path.module}/../.build/optimized.zip"
}

resource "aws_lambda_function" "optimized" {
  function_name    = "${var.project_name}-optimized"
  filename         = data.archive_file.optimized.output_path
  source_code_hash = data.archive_file.optimized.output_base64sha256
  handler          = "index.handler"
  runtime          = "nodejs20.x"
  role             = aws_iam_role.lambda_exec.arn
  memory_size      = var.lambda_memory_mb
  timeout          = var.lambda_timeout_sec

  environment {
    variables = merge(local.common_env_vars, {
      CACHE_TTL_SECONDS    = "60"
      MAX_QUERY_DEPTH      = "7"
      MAX_QUERY_COMPLEXITY = "200"
    })
  }

  tracing_config {
    mode = "Active"
  }

  depends_on = [aws_cloudwatch_log_group.optimized]
}

resource "aws_cloudwatch_log_group" "optimized" {
  name              = "/aws/lambda/${var.project_name}-optimized"
  retention_in_days = 7
}
