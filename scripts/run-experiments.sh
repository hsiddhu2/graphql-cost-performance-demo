#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Get endpoints from Terraform
cd "$BASE/terraform"
export API_BASE_URL=$(terraform output -raw api_base_url)
export NAIVE_ENDPOINT=$(terraform output -raw naive_endpoint)
export DATALOADER_ENDPOINT=$(terraform output -raw dataloader_endpoint)
export UNBOUNDED_ENDPOINT=$(terraform output -raw unbounded_endpoint)
export OPTIMIZED_ENDPOINT=$(terraform output -raw optimized_endpoint)

echo "=== Running Experiments ==="
echo "Naive endpoint:      $NAIVE_ENDPOINT"
echo "DataLoader endpoint: $DATALOADER_ENDPOINT"
echo ""

# Check artillery
if ! command -v artillery &>/dev/null; then
  echo "Installing Artillery..."
  npm install -g artillery
fi

RESULTS_DIR="$BASE/experiments/results/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$RESULTS_DIR"

echo ""
echo "=== EXPERIMENT 1: Naive N+1 resolver ==="
echo "Watch CloudWatch during this run. Screenshot Lambda Duration P99."
echo ""
artillery run \
  --output "$RESULTS_DIR/naive-results.json" \
  "$BASE/experiments/artillery/naive-load.yml"

echo ""
echo "=== EXPERIMENT 2: DataLoader resolver (same query) ==="
echo "Compare Lambda Duration P99 vs Experiment 1."
echo ""
artillery run \
  --output "$RESULTS_DIR/dataloader-results.json" \
  "$BASE/experiments/artillery/dataloader-load.yml"

echo ""
echo "=== EXPERIMENT 3: Depth bomb (no guardrails) ==="
echo "Watch Lambda timeout errors in CloudWatch."
echo ""
artillery run \
  --output "$RESULTS_DIR/depth-bomb-results.json" \
  "$BASE/experiments/artillery/depth-bomb-load.yml"

echo ""
echo "=== Generating HTML reports ==="
for f in "$RESULTS_DIR"/*.json; do
  artillery report "$f" --output "${f%.json}.html"
done

echo ""
echo "=== Results saved to: $RESULTS_DIR ==="
echo ""
echo "Next steps:"
echo "  1. Open CloudWatch dashboard for screenshots:"
echo "     https://console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards"
echo "  2. Check X-Ray traces to see DDB call counts:"
echo "     https://console.aws.amazon.com/xray/home#/traces"
echo "  3. Open Artillery HTML reports:"
ls "$RESULTS_DIR"/*.html 2>/dev/null || echo "  (no HTML reports generated)"
