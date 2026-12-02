#!/usr/bin/env bash
# Publishes the public site to the gh-pages branch, which GitHub Pages serves on archieowenracing.com.
# Only public files go out (HTML, images/, sold.json), so docs/, netlify/, cloudflare/, README and
# package.json are never served (/docs/* gets the 404 page). The dynamic parts (live availability,
# form submissions, Stripe webhook) run on the Cloudflare Pages worker at archie-owen-racing.pages.dev,
# which the pages call by absolute URL. Run from a checkout of main after every merge, alongside the
# Cloudflare deploy: ./github-pages/publish.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=$(git rev-parse --short HEAD)
OUT=$(mktemp -d)
cp ./*.html sold.json "$OUT"/
cp -r images "$OUT"/
echo "archieowenracing.com" > "$OUT/CNAME"
touch "$OUT/.nojekyll"
cd "$OUT"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name || echo site)" -c user.email="$(git -C "$OLDPWD" config user.email || echo site@archieowenracing.com)" \
  commit -qm "Publish site from main@$SRC [skip netlify]"
git push -qf "$(git -C "$OLDPWD" remote get-url origin)" gh-pages:gh-pages
cd - >/dev/null && rm -rf "$OUT"
echo "Published main@$SRC to gh-pages"
