#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.cargo/bin:$PATH"
if ! command -v rustup >/dev/null; then
  curl --proto '=https' --tlsv1.2 -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain none
fi
rustup toolchain install 1.90.0 --profile minimal --target wasm32-unknown-unknown
cargo build --release --locked --target wasm32-unknown-unknown
mkdir -p dist
cp web/* target/wasm32-unknown-unknown/release/rumbo.wasm dist/
cp node_modules/pdfjs-dist/build/pdf{,.worker}.min.mjs dist/
cp node_modules/lucide/dist/umd/lucide.min.js dist/
cp node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2 dist/font.woff2
for dep in lucide pdfjs-dist @fontsource-variable/manrope; do cp node_modules/$dep/LICENSE "dist/${dep##*/}-LICENSE.txt"; done
