#!/usr/bin/env bash
# Runs once when the codespace / dev container is created.
#
# Each step is independent: a failure is reported but doesn't stop the later
# steps (e.g. a broken apt repo shouldn't prevent installing Claude Code).
set -uo pipefail

failed=()
step() {
  local name="$1"; shift
  echo "==> $name"
  if ! "$@"; then
    echo "!! step failed: $name" >&2
    failed+=("$name")
  fi
}

install_chrome_deps() {
  # The universal image ships a Yarn apt repo whose signing key has expired,
  # which makes `apt-get update` exit non-zero. We don't need it (yarn comes
  # from npm/corepack), so drop it.
  sudo rm -f /etc/apt/sources.list.d/yarn.list
  # Don't let some other stale third-party repo block the install either.
  sudo apt-get update -qq || echo "apt-get update reported errors; continuing"

  # System libraries Puppeteer's Chrome needs for `npm run pdf`.
  # Ubuntu 24.04+ renamed several of these with a "t64" suffix; pick whichever
  # name this distro has.
  local pkgs=() p
  for p in libatk1.0-0 libatk-bridge2.0-0 libcups2 libxkbcommon0 libasound2 \
           libgbm1 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libatspi2.0-0; do
    if apt-cache show "${p}t64" >/dev/null 2>&1; then pkgs+=("${p}t64"); else pkgs+=("$p"); fi
  done
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "${pkgs[@]}"
}

install_chrome() {
  # npm doesn't run Puppeteer's postinstall until it is approved, so fetch its
  # Chrome explicitly.
  (cd book && npx --yes puppeteer browsers install chrome)
}

install_claude() {
  # Native installer; puts `claude` in ~/.local/bin.
  if command -v claude >/dev/null 2>&1 || [ -x "$HOME/.local/bin/claude" ]; then
    echo "already installed"; return 0
  fi
  curl -fsSL https://claude.ai/install.sh | bash
}

step "Claude Code"        install_claude
step "Chrome system libs" install_chrome_deps
step "npm install"        npm install
step "Puppeteer Chrome"   install_chrome

if [ ${#failed[@]} -gt 0 ]; then
  echo "post-create finished with failures: ${failed[*]}" >&2
  exit 1
fi
echo "post-create finished OK"
