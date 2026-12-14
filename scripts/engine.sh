#!/usr/bin/env bash
# Build tax-wasm from the tax-engine commit named in engine.lock, into
# target/engine/pkg. Every input that shapes the bytes is pinned:
#
# - the engine's source: the public repository at the commit (never a local
#   path), checked to be that commit;
# - its dependencies: `cargo build --locked`, from the engine's Cargo.lock;
# - the compiler: the Rust version in engine.lock (rustup installs it);
# - wasm-pack: a release download checked against its SHA-256;
# - wasm-bindgen's CLI: the version in the engine's Cargo.lock, built with
#   `cargo install --locked` from crates.io, which checks every crate's
#   checksum. wasm-pack runs with --mode no-install, so it never downloads
#   one of its own, and with --no-opt, so it never downloads wasm-opt.
#
# Does nothing when target/engine/pkg already holds that commit, built with
# that toolchain. Needs git, curl and rustup.
set -euo pipefail

cd "$(dirname "$0")/.."
root=$PWD
repo=$(awk '$1 == "repository" { print $2 }' engine.lock)
commit=$(awk '$1 == "commit" { print $2 }' engine.lock)
rust=$(awk '$1 == "rust" { print $2 }' engine.lock)
[[ $repo =~ ^https://github\.com/[A-Za-z0-9._/-]+\.git$ ]] || { echo "engine.lock: bad repository" >&2; exit 1; }
[[ $commit =~ ^[0-9a-f]{40}$ ]] || { echo "engine.lock: commit must be a full 40-character SHA" >&2; exit 1; }
[[ $rust =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "engine.lock: rust must be a version such as 1.100.1" >&2; exit 1; }

out=$root/target/engine
pkg=$out/pkg
stamp="$commit rust-$rust"
if [[ -f $pkg/.commit && $(cat "$pkg/.commit") == "$stamp" ]]; then
  exit 0
fi

# wasm-pack, pinned.
WASM_PACK_VERSION=0.15.1
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) triple=x86_64-unknown-linux-musl sum=410101009739b9d01c7d5affaaad6e9c9a24b4cba6791a4805db8e89b9bf7af2 ;;
  Linux-aarch64) triple=aarch64-unknown-linux-musl sum=7004853c7925ae1984033b5f25866ec604bbc921ef956d5e6c5595bc5af6d30c ;;
  Darwin-arm64) triple=aarch64-apple-darwin sum=bcaf2a418ae39c874b072ea122fec58e11970862cbd8fd4eca2f00a17f76c536 ;;
  Darwin-x86_64) triple=x86_64-apple-darwin sum=9387715ad345a1fe58751d60c80f49d9139957540728bafd0668d005a37cef62 ;;
  *) echo "engine: no pinned wasm-pack for $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac
tools=$root/target/tools
wasm_pack=$tools/wasm-pack-v$WASM_PACK_VERSION-$triple/wasm-pack
if [[ ! -x $wasm_pack ]]; then
  mkdir -p "$tools"
  tarball=$tools/wasm-pack-v$WASM_PACK_VERSION-$triple.tar.gz
  curl -fsSLo "$tarball" "https://github.com/wasm-bindgen/wasm-pack/releases/download/v$WASM_PACK_VERSION/wasm-pack-v$WASM_PACK_VERSION-$triple.tar.gz"
  if command -v sha256sum >/dev/null; then got=$(sha256sum "$tarball" | cut -d' ' -f1); else got=$(shasum -a 256 "$tarball" | cut -d' ' -f1); fi
  [[ $got == "$sum" ]] || { rm -f "$tarball"; echo "engine: wasm-pack checksum mismatch" >&2; exit 1; }
  tar -xzf "$tarball" -C "$tools"
  rm -f "$tarball"
fi

# The engine's source at the pinned commit. Its build output (target/) is
# kept between runs, and CI caches it.
src=$out/src
mkdir -p "$src"
git -C "$src" init -q
git -C "$src" fetch -q --depth 1 "$repo" "$commit"
git -C "$src" -c advice.detachedHead=false checkout -q -f FETCH_HEAD
git -C "$src" clean -q -ffdx -e /target
[[ $(git -C "$src" rev-parse HEAD) == "$commit" ]] || { echo "engine: fetched the wrong commit" >&2; exit 1; }

# The pinned compiler.
rustup toolchain install "$rust" --profile minimal --target wasm32-unknown-unknown >/dev/null
export RUSTUP_TOOLCHAIN=$rust

# wasm-bindgen's CLI at the version the engine locks.
bindgen=$(awk '/^name = "wasm-bindgen"$/ { getline; sub(/^version = "/, ""); sub(/"$/, ""); print; exit }' "$src/Cargo.lock")
[[ $bindgen =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "engine: no wasm-bindgen version in the engine's Cargo.lock" >&2; exit 1; }
bindgen_root=$tools/wasm-bindgen-$bindgen-rust-$rust
if [[ ! -x $bindgen_root/bin/wasm-bindgen ]]; then
  cargo install --quiet --locked wasm-bindgen-cli --version "$bindgen" --root "$bindgen_root"
fi
export PATH=$bindgen_root/bin:$PATH

rm -rf "$pkg"
"$wasm_pack" --quiet build "$src/crates/tax-wasm" --mode no-install --no-opt --target web --release --out-dir "$pkg" --no-pack -- --locked
echo "$stamp" > "$pkg/.commit"
echo "engine: tax-wasm built from $commit with Rust $rust and wasm-bindgen $bindgen"
