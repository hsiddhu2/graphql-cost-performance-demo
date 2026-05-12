# All tables use on-demand billing (pay per request) - realistic for demo
# and directly shows cost scaling with query volume

resource "aws_dynamodb_table" "sections" {
  name         = "${var.project_name}-sections"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }
}

resource "aws_dynamodb_table" "authors" {
  name         = "${var.project_name}-authors"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }
}

resource "aws_dynamodb_table" "books" {
  name         = "${var.project_name}-books"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  attribute {
    name = "authorId"
    type = "S"
  }

  attribute {
    name = "sectionId"
    type = "S"
  }

  # GSI for author->books resolution
  global_secondary_index {
    name            = "authorId-index"
    hash_key        = "authorId"
    projection_type = "ALL"
  }

  # GSI for section->books resolution
  global_secondary_index {
    name            = "sectionId-index"
    hash_key        = "sectionId"
    projection_type = "ALL"
  }
}

resource "aws_dynamodb_table" "patrons" {
  name         = "${var.project_name}-patrons"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }
}

resource "aws_dynamodb_table" "loans" {
  name         = "${var.project_name}-loans"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  attribute {
    name = "patronId"
    type = "S"
  }

  attribute {
    name = "bookId"
    type = "S"
  }

  global_secondary_index {
    name            = "patronId-index"
    hash_key        = "patronId"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "bookId-index"
    hash_key        = "bookId"
    projection_type = "ALL"
  }
}

resource "aws_dynamodb_table" "reviews" {
  name         = "${var.project_name}-reviews"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  attribute {
    name = "bookId"
    type = "S"
  }

  attribute {
    name = "patronId"
    type = "S"
  }

  global_secondary_index {
    name            = "bookId-index"
    hash_key        = "bookId"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "patronId-index"
    hash_key        = "patronId"
    projection_type = "ALL"
  }
}
