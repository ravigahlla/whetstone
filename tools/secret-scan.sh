#!/bin/sh
# Finds gitleaks on PATH or in ~/.local/bin. A missing scanner fails the commit.
# Usage: secret-scan.sh staged | history
bin=$(command -v gitleaks || echo "$HOME/.local/bin/gitleaks")
case "$1" in
  staged) exec "$bin" git --pre-commit --staged --redact --verbose --no-banner ;;
  history) exec "$bin" git --redact --verbose --no-banner ;;
  *) echo "usage: secret-scan.sh staged|history" >&2; exit 2 ;;
esac
