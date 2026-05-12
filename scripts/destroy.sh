#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "=== DESTROYING all demo infrastructure ==="
echo ""
echo "This will delete:"
echo "  - 4 Lambda functions"
echo "  - 6 DynamoDB tables (ALL DATA)"
echo "  - API Gateway"
echo "  - CloudWatch log groups"
echo ""
read -p "Type 'destroy' to confirm: " CONFIRM

if [ "$CONFIRM" != "destroy" ]; then
  echo "Cancelled."
  exit 0
fi

cd "$BASE/terraform"
terraform destroy -auto-approve

echo ""
echo "=== All resources destroyed. AWS billing stopped. ==="
