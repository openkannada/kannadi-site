#!/bin/sh
# Builds kannadi-wasm at the commit in kannadi.rev into src/editor/wasm, and again with its PDF reader into
# src/editor/pdf, the typing engine with its model into src/editor/typing, and the speller from kannada-spell-rs at
# the commit in kannada-spell.rev into src/editor/spell.
# KANNADI_DIR and KANNADA_SPELL_DIR point at existing checkouts; otherwise they are cloned into .kannadi and
# .kannada-spell.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
rev=$(tr -d '[:space:]' < "$root/kannadi.rev")
src=${KANNADI_DIR:-"$root/.kannadi"}
out="$root/src/editor/wasm"
pdf="$root/src/editor/pdf"
typing="$root/src/editor/typing"
search="$root/src/literature/wasm"
spell_rev=$(tr -d '[:space:]' < "$root/kannada-spell.rev")
spell_src=${KANNADA_SPELL_DIR:-"$root/.kannada-spell"}
spell="$root/src/editor/spell"

# checkout <dir> <rev> <repository> <own checkout given>: clones or checks out the commit, then checks it is clean.
checkout() {
  if [ -z "$4" ]; then
    if [ ! -d "$1/.git" ]; then
      git clone --quiet --filter=blob:none "$3" "$1"
    fi
    git -C "$1" fetch --quiet origin "$2"
    git -C "$1" -c advice.detachedHead=false checkout --quiet "$2"
  fi
  have=$(git -C "$1" rev-parse HEAD)
  if [ "$have" != "$2" ]; then
    echo "$1 is at $have; the build wants $2." >&2
    exit 1
  fi
  if [ -n "$(git -C "$1" status --porcelain --untracked-files=no)" ]; then
    echo "$1 has uncommitted changes; build from a clean checkout." >&2
    exit 1
  fi
}

# bindgen <checkout>: checks that the installed wasm-bindgen is the version its Cargo.lock names.
bindgen() {
  want=$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"/, ""); print }' "$1/Cargo.lock")
  found=$(wasm-bindgen --version 2>/dev/null | awk '{ print $2 }' || true)
  if [ "$found" != "$want" ]; then
    echo "wasm-bindgen $want is needed for $1 (found '${found:-none}')." >&2
    echo "Install it: cargo install wasm-bindgen-cli --version $want --locked" >&2
    exit 1
  fi
}

checkout "$src" "$rev" https://github.com/openkannada/kannadi.git "${KANNADI_DIR:-}"
checkout "$spell_src" "$spell_rev" https://github.com/openkannada/kannada-spell-rs.git "${KANNADA_SPELL_DIR:-}"
# The speller build below runs from inside its checkout, so its paths must not be relative.
spell_src=$(cd "$spell_src" && pwd)
bindgen "$src"
bindgen "$spell_src"

cargo build -p kannadi-wasm --lib --profile wasm --locked --target wasm32-unknown-unknown \
  --manifest-path "$src/Cargo.toml"

rm -rf "$out"
# Function names are about a fifth of the file and only label stack traces.
wasm-bindgen --target web --remove-name-section --out-dir "$out" \
  "${CARGO_TARGET_DIR:-$src/target}/wasm32-unknown-unknown/wasm/kannadi_wasm.wasm"
echo "Built $out at kannadi $(printf '%.7s' "$rev") ($(wc -c < "$out/kannadi_wasm_bg.wasm" | tr -d ' ') bytes of wasm)"
# The PDF reader makes the module 4 times larger, so the editor loads this build only when a PDF is opened.
"$src/crates/kannadi-wasm/pdf.sh" "$pdf"
"$src/crates/kannadi-typing-wasm/build.sh" "$typing"
# Cloudflare does not compress binary files, so the model ships gzipped and the editor unpacks it.
gzip -9 -n -c "$typing/kn.typing" > "$typing/kn.typing.gz"
"$src/crates/kannadi-search-wasm/build.sh" "$search"
# The library pages fetch the analyzer gzipped and unpack it, as the editor does the typing model.
gzip -9 -n -c "$search/kannadi_search_wasm_bg.wasm" > "$search/kannadi_search_wasm_bg.wasm.gz"

# The speller: its WebAssembly module, and the web speller file named by its format version, so a page never pairs
# the module with a file it cannot read.
spell_target=${CARGO_TARGET_DIR:-$spell_src/target}
cargo build -p kannada-spell-wasm --lib --profile wasm --locked --target wasm32-unknown-unknown \
  --manifest-path "$spell_src/Cargo.toml"
cargo build -p kannada-spell-cli --release --locked --manifest-path "$spell_src/Cargo.toml"
rm -rf "$spell"
wasm-bindgen --target web --remove-name-section --remove-producers-section --out-dir "$spell" \
  "$spell_target/wasm32-unknown-unknown/wasm/kannada_spell_wasm.wasm"
format=$(sed -n 's/^pub const FORMAT_VERSION: u8 = \([0-9][0-9]*\);$/\1/p' "$spell_src/crates/kannada-spell/src/speller.rs")
[ -n "$format" ] || { echo "No FORMAT_VERSION in kannada-spell's speller.rs." >&2; exit 1; }
(cd "$spell_src" && scripts/build.sh "$spell_target/release/kannada-spell")
gzip -9 -n -c "$spell_src/dist/kn_IN-web.kspell" > "$spell/kn_IN-web.v$format.kspell.gz"
echo "Built $spell at kannada-spell-rs $(printf '%.7s' "$spell_rev"): $(wc -c < "$spell/kannada_spell_wasm_bg.wasm" | tr -d ' ') bytes of wasm, $(wc -c < "$spell/kn_IN-web.v$format.kspell.gz" | tr -d ' ') bytes of speller, gzipped"
