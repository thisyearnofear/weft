#!/usr/bin/env bash
# Pre-commit hook — secrets detection
# Blocks commits containing what look like private keys or API tokens.
# Installed via: ln -sf ../../scripts/pre-commit.sh .git/hooks/pre-commit

set -euo pipefail

RED='\033[0;31m'
NC='\033[0m' # No Color

echo "🔍 Checking for secrets in staged changes..."

# Use ripgrep if available, otherwise fall back to POSIX extended grep.
# Patterns below are ERE-compatible ([[:space:]] instead of \s) so both
# engines accept them — grep -P is GNU/Linux-only and fails on macOS.
if command -v rg &>/dev/null; then
  GREP_CMD="rg -qi -e"
else
  GREP_CMD="grep -Eqi -e"
fi

# Patterns that look like private keys or API tokens. A bare 64-hex string is
# not treated as a secret in ordinary source/evidence files: transaction hashes,
# ciphertext handles and bytes32 ids have exactly the same shape and are public
# in this repository. Key-shaped assignments are still blocked, and env-like
# files get a stricter bare-hex scan below.
SECRET_PATTERNS=(
  # Named Ethereum/generic hex private keys, with or without 0x, in JSON/JS/YAML/env syntax.
  '(private[-_]?key|secret[-_]?key)["'\'']?[[:space:]]*[:=][[:space:]]*["'\'']?(0x)?[0-9a-fA-F]{64}([^0-9a-fA-F]|$)'
  '--private[-_]?key[[:space:]]+["'\'']?(0x)?[0-9a-fA-F]{64}([^0-9a-fA-F]|$)'
  # API keys for known providers
  'sk-[A-Za-z0-9_-]{20,}'       # OpenAI-style
  'kh_[A-Za-z0-9_-]{10,}'       # KeeperHub-style
  'modalresearch_[A-Za-z0-9_-]+' # Modal
  'rc_[A-Za-z0-9_-]{30,}'       # Featherless/other
  'fal_key[=:][[:space:]]*["'\'']?[a-f0-9-]+:[a-f0-9-]+'  # fal.ai
  'KIMI_API_KEY[=:][[:space:]]*["'\'']?sk-[A-Za-z0-9]+'
)

FOUND=0

# Only check staged files (those about to be committed)
while IFS= read -r -d '' file; do
  # Skip binary files
  if [[ "$(file -b --mime-encoding "$file" 2>/dev/null)" == "binary" ]]; then
    continue
  fi

  # Only scan added lines (not deletions/context) — removing an old demo hash
  # must not false-positive as "introducing a secret".
  staged_adds=$(git diff --cached -U0 -- "$file" 2>/dev/null | grep '^+' | grep -v '^+++' || true)
  if [[ -z "$staged_adds" ]]; then
    continue
  fi

  for pattern in "${SECRET_PATTERNS[@]}"; do
    if echo "$staged_adds" | $GREP_CMD "$pattern"; then
      echo -e "${RED}⚠️  Possible secret detected in $file${NC}"
      echo "   Matched pattern: $pattern"
      FOUND=1
    fi
  done

  # Env-like files should never carry unexplained 64-hex material, even if the
  # variable name does not include PRIVATE_KEY. Public transaction hashes do not
  # belong in env files, so this stricter scan has low false-positive cost there.
  base=$(basename "$file")
  if [[ "$base" == ".env" || "$base" == .env.* || "$base" == *.env || "$base" == *.env.* ]]; then
    if echo "$staged_adds" | $GREP_CMD '(^|[^0-9a-fA-F])(0x)?[0-9a-fA-F]{64}([^0-9a-fA-F]|$)'; then
      echo -e "${RED}⚠️  Possible bare private key detected in $file${NC}"
      FOUND=1
    fi
  fi
done < <(git diff --cached --name-only -z -- . ':!:*.sol' ':!:*.md')

if [ "$FOUND" -eq 1 ]; then
  echo -e "${RED}❌ Commit blocked — remove secrets before committing.${NC}"
  echo "   If this is a false positive, use --no-verify to skip."
  exit 1
fi

echo "✅ No secrets found in staged changes."
exit 0
