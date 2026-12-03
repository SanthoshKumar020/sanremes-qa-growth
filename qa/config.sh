# qa/config.sh — one place for every path the QA mode needs.
# Source it:  . "$(dirname "$0")/config.sh"
# Override any value by exporting it before sourcing.

# SanRemes checkout this harness tests. Default: the v0.1.37 release worktree.
SANREMES_DIR="${SANREMES_DIR:-$HOME/workspace/sanremes-v0137}"

# The commit the harness is pinned to (see TARGET.md). The runner warns and
# records the actual HEAD when the checkout differs — it never silently tests
# a different version.
TARGET_COMMIT="${TARGET_COMMIT:-96bfbae5}"

# Where run logs go. One Markdown file per run: qa/runs/<YYYY-MM-DD-HHMM>.md
QA_RUNS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/runs"

# Node memory cap for SanRemes typechecks (the full tsc -b OOMs at 6 GB on
# this VM; one-at-a-time with this cap is the house rule).
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=4096}"

# pnpm location (SanRemes dev setup).
export PATH="$HOME/.local/bin:$PATH"
