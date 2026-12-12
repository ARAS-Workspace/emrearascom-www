#!/usr/bin/env bash
# Trigger the deploy-emrearascom-www workflow.
# The workflow tests main and publishes the dist/ it built to the target.
# Usage: .github/scripts/deploy.sh <preview|production>
set -euo pipefail

REPO="ARAS-Workspace/emrearascom-www"
WORKFLOW="deploy-emrearascom-www.yml"
REF="main"

TARGET="${1:-}"

if [[ "$TARGET" != "preview" && "$TARGET" != "production" ]]; then
    echo "Usage: .github/scripts/deploy.sh <preview|production>"
    exit 1
fi

if ! command -v gh &>/dev/null; then
    echo "GitHub CLI (gh) required: brew install gh"
    exit 1
fi

echo "Workflow: ${WORKFLOW}"
echo "Ref     : ${REF}"
echo "Target  : ${TARGET}"
echo ""

gh workflow run "$WORKFLOW" \
    --repo "$REPO" \
    --ref "$REF" \
    --raw-field target="$TARGET"

echo "Triggered. Watch: gh run list --repo ${REPO} --workflow ${WORKFLOW}"
