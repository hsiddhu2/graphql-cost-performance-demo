#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "=== GraphQL Library Demo Deployment ==="
echo ""

# Check required tools
for tool in terraform npm aws; do
  if ! command -v "$tool" &>/dev/null; then
    echo "ERROR: $tool not found. Install it first."
    exit 1
  fi
done

# Build Lambdas first
echo "Step 1: Building Lambda functions..."
bash "$BASE/scripts/build.sh"

# Terraform plan + apply
echo ""
echo "Step 2: Deploying infrastructure..."
cd "$BASE/terraform"

if [ ! -f "terraform.tfvars" ]; then
  echo ""
  echo "ERROR: terraform.tfvars not found."
  echo "Create it from the example:"
  echo "  cp terraform.tfvars.example terraform.tfvars"
  exit 1
fi

terraform init -upgrade
terraform plan -out=tfplan
echo ""
read -p "Apply? [y/N] " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
  terraform apply tfplan
  echo ""
  echo "=== Deployed! Endpoints: ==="
  terraform output
else
  echo "Cancelled."
  exit 0
fi

# Seed data
echo ""
read -p "Seed DynamoDB with library data? [y/N] " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
  bash "$BASE/scripts/seed.sh"
fi
