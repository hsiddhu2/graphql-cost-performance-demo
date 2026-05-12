data "aws_iam_policy_document" "lambda_assume_role" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "lambda_exec" {
  name               = "${var.project_name}-lambda-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy_attachment" "lambda_xray" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/AWSXRayDaemonWriteAccess"
}

data "aws_iam_policy_document" "lambda_dynamodb" {
  statement {
    effect = "Allow"
    actions = [
      "dynamodb:GetItem",
      "dynamodb:BatchGetItem",
      "dynamodb:PutItem",
      "dynamodb:BatchWriteItem",
      "dynamodb:Query",
      "dynamodb:Scan",
    ]
    resources = [
      aws_dynamodb_table.books.arn,
      aws_dynamodb_table.authors.arn,
      aws_dynamodb_table.patrons.arn,
      aws_dynamodb_table.loans.arn,
      aws_dynamodb_table.reviews.arn,
      aws_dynamodb_table.sections.arn,
      "${aws_dynamodb_table.books.arn}/index/*",
      "${aws_dynamodb_table.loans.arn}/index/*",
      "${aws_dynamodb_table.reviews.arn}/index/*",
    ]
  }
}

resource "aws_iam_role_policy" "lambda_dynamodb" {
  name   = "${var.project_name}-dynamodb-policy"
  role   = aws_iam_role.lambda_exec.id
  policy = data.aws_iam_policy_document.lambda_dynamodb.json
}

# Seed script role (needs write access)
resource "aws_iam_role" "seed_exec" {
  name               = "${var.project_name}-seed-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

data "aws_iam_policy_document" "seed_dynamodb" {
  statement {
    effect = "Allow"
    actions = [
      "dynamodb:PutItem",
      "dynamodb:BatchWriteItem",
      "dynamodb:DeleteItem",
    ]
    resources = [
      aws_dynamodb_table.books.arn,
      aws_dynamodb_table.authors.arn,
      aws_dynamodb_table.patrons.arn,
      aws_dynamodb_table.loans.arn,
      aws_dynamodb_table.reviews.arn,
      aws_dynamodb_table.sections.arn,
    ]
  }
}

resource "aws_iam_role_policy" "seed_dynamodb" {
  name   = "${var.project_name}-seed-policy"
  role   = aws_iam_role.seed_exec.id
  policy = data.aws_iam_policy_document.seed_dynamodb.json
}
