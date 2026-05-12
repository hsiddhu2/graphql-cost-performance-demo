#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="$BASE/.build"
mkdir -p "$BUILD_DIR"

# Copy schema to each Lambda dir (each Lambda bundles its own copy)
SCHEMA="$BASE/src/schema/schema.graphql"

echo "=== Building Lambda functions ==="

for VARIANT in naive dataloader unbounded optimized; do
  LAMBDA_DIR="$BASE/src/lambda/$VARIANT"
  echo ""
  echo "--- Building: $VARIANT ---"

  # Copy schema into Lambda dir for bundling
  cp "$SCHEMA" "$LAMBDA_DIR/schema.graphql"

  # Install dependencies
  cd "$LAMBDA_DIR"
  npm install --silent

  # Bundle with esbuild
  npx esbuild index.ts \
    --bundle \
    --platform=node \
    --target=node20 \
    --outfile=dist/index.js \
    --external:@aws-sdk/client-dynamodb \
    --external:@aws-sdk/lib-dynamodb \
    --external:@aws-sdk/util-dynamodb

  # Copy schema into dist (Lambda reads it at runtime)
  cp schema.graphql dist/schema.graphql

  # Zip for Terraform
  cd dist
  zip -q -r "$BUILD_DIR/$VARIANT.zip" .
  echo "  Built: $BUILD_DIR/$VARIANT.zip ($(du -sh "$BUILD_DIR/$VARIANT.zip" | cut -f1))"
  cd "$BASE"
done

echo ""
echo "=== Build complete ==="
ls -lh "$BUILD_DIR"/*.zip
