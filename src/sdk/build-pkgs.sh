#!/usr/bin/env bash
# Builds security-patched packages with the official OpenWrt SDK for one target, for the
# Image Builder to use instead of the release's own (called by build.sh).
#
#   src/sdk/build-pkgs.sh <openwrt-version> <target, e.g. bcm27xx/bcm2711> <work dir> <dest dir>
#
# Packages (recipes in src/sdk/packages, copied from OpenWrt at the commit noted here):
#   mbedtls  3.6.8 (security release; openwrt main 557a1dc6), replaces 3.6.7
# Drop a package here once the OpenWrt release Roam builds on ships the same fixes.
set -euo pipefail
VER=$1 TGT=$2 WORK=$3 DEST=$4
HERE=$(cd "$(dirname "$0")" && pwd)
URL="https://downloads.openwrt.org/releases/$VER/targets/$TGT"

# ---- SDK download (checksum-verified, reused when cached) ----
SUMS=$(curl -fsSL "$URL/sha256sums")
NAME=$(awk '$2 ~ /^\*openwrt-sdk-.*\.tar\.zst$/ { sub(/^\*/, "", $2); print $2 }' <<<"$SUMS")
[[ -n $NAME ]] || { echo "no SDK listed in $URL/sha256sums" >&2; exit 1; }
SHA=$(awk -v f="*$NAME" '$2==f{print $1}' <<<"$SUMS")
SDK="$WORK/${NAME%.tar.zst}"
if [[ ! -d $SDK ]]; then
  echo "$SHA  $WORK/$NAME" | sha256sum -c --status - 2>/dev/null || { echo "Downloading SDK for $TGT ..."; curl -fSL -o "$WORK/$NAME" "$URL/$NAME"; }
  echo "$SHA  $WORK/$NAME" | sha256sum -c -
  tar --zstd -xf "$WORK/$NAME" -C "$WORK"
fi

cd "$SDK"
# ---- Our patched packages (local packages take precedence over feeds) ----
mkdir -p package/roam
rsync -a --delete "$HERE/packages/" package/roam/
cat > .config <<EOC
# CONFIG_ALL is not set
# CONFIG_ALL_NONSHARED is not set
# CONFIG_ALL_KMODS is not set
CONFIG_PACKAGE_libmbedtls=m
EOC
# defconfig runs the SDK's prerequisite check (needs .config first: without one, make
# would start the interactive menuconfig). The check wants ncurses headers, which only
# menuconfig uses: if they are the only thing missing (no root to install them), go on;
# any other missing build tool stops the build.
if ! out=$(make defconfig 2>&1); then
  missing=$(grep 'Build dependency:' <<<"$out" | sort -u || true)
  if [[ -n $missing ]] && ! grep -qv 'Please install ncurses' <<<"$missing"; then
    echo "SDK: ncurses headers missing (only needed for menuconfig); continuing"
    touch staging_dir/host/.prereq-build
    make defconfig >/dev/null
  else
    echo "$out" | tail -20 >&2; exit 1
  fi
fi
make -j"$(nproc)" package/roam/mbedtls/compile >/dev/null || {
  echo "SDK build failed; re-running single-threaded for the log" >&2
  make -j1 V=s package/roam/mbedtls/compile 2>&1 | tail -60 >&2; exit 1; }

mkdir -p "$DEST"
n=0
for p in "libmbedtls21-3.6.8-r2"; do
  f=$(find bin/packages -name "$p.apk" | head -1)
  [[ -n $f ]] || { echo "SDK build did not produce $p.apk" >&2; exit 1; }
  cp "$f" "$DEST/"; n=$((n + 1))
done
echo "SDK: $n patched packages for $TGT -> $DEST"
