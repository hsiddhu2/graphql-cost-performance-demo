#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SEED_DIR="$BASE/src/seed"

echo "=== Seeding DynamoDB ==="

cd "$BASE/terraform"
export TABLE_BOOKS="graphql-library-books"
export TABLE_AUTHORS="graphql-library-authors"
export TABLE_PATRONS="graphql-library-patrons"
export TABLE_LOANS="graphql-library-loans"
export TABLE_REVIEWS="graphql-library-reviews"
export TABLE_SECTIONS="graphql-library-sections"
export AWS_REGION="${AWS_REGION:-us-east-1}"

echo "Tables:"
echo "  Books:   $TABLE_BOOKS"
echo "  Authors: $TABLE_AUTHORS"
echo "  Patrons: $TABLE_PATRONS"
echo "  Loans:   $TABLE_LOANS"
echo "  Reviews: $TABLE_REVIEWS"
echo "  Sections: $TABLE_SECTIONS"
echo ""

cd "$SEED_DIR"
npm install --silent 2>/dev/null
mkdir -p dist
npx esbuild index.ts \
  --bundle --platform=node --target=node20 \
  --outfile=dist/index.js \
  --external:@aws-sdk/client-dynamodb \
  --external:@aws-sdk/lib-dynamodb \
  2>/dev/null

node dist/index.js
