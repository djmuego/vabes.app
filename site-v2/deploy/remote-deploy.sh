# Vabes site v2 - remote atomic release. Run via: ssh webmoon "REL=<name> bash -s" < remote-deploy.sh
set -eu
base=/var/www/vabes.app
: "${REL:?REL is required}"
release="$base/releases/$REL"
archive="$base/deploy/vabes-$REL.tar.gz"
test -L "$base/current"
previous=$(readlink -f "$base/current")
case "$previous" in "$base"/releases/*) ;; *) echo "current is not a release: $previous"; exit 1;; esac
test ! -e "$release"
test -f "$archive"
mkdir "$release"
tar -xzf "$archive" -C "$release"
for route in "" features/ start/ method/ pricing/ help/ about/ privacy/ terms/ assistant/ examples/tennis-app/ journal/ journal/one-clear-loop/ journal/owner-decisions/ journal/honest-agent-status/; do
  test -s "$release/${route}index.html"
  test -s "$release/ru/${route}index.html"
done
for f in v2.css v2.js theme-init.js assets/owls.js assets/mascot/natural-owl.js assets/mascot/theme-motion.js assets/interface/home-ru.webp assets/social-preview-ru.png assets/social-preview-en.png release-manifest.json; do
  test -s "$release/$f"
done
chmod -R a+rX "$release"
test ! -e "$base/current-$REL"
ln -s "$release" "$base/current-$REL"
mv -Tf "$base/current-$REL" "$base/current"
printf 'previous=%s\nactive=%s\n' "$previous" "$(readlink -f "$base/current")"
printf 'ROLLBACK: ssh webmoon "ln -s %s %s/current-rollback && mv -Tf %s/current-rollback %s/current"\n' "$previous" "$base" "$base" "$base"
