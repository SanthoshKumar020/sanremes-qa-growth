#!/usr/bin/env bash
# Post gate tests — proves post.mjs refuses cleanly in every case where it
# must, and previews correctly when the gates pass. Nothing here posts
# anything anywhere: the only "success" path exercised is --dry-run, and
# the accounts it uses are a scratch copy (SHOWCASE_ACCOUNTS_FILE) with
# fake tokens, never the real config.
set -u
cd "$(dirname "$0")/.." || exit 1
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
FAIL=0
expect_refuse() { # expect_refuse <label> <pattern> <command...>
  local label="$1" pattern="$2"; shift 2
  local out
  if out=$("$@" 2>&1); then
    echo "FAIL: $label — exited 0, expected refusal"; FAIL=1
  elif echo "$out" | grep -qi "$pattern"; then
    echo "PASS: $label"
  else
    echo "FAIL: $label — refusal message did not mention '$pattern': $out"; FAIL=1
  fi
}

# A rendered clip with an unapproved manifest (real config: all accounts pending).
ffmpeg -v error -f lavfi -i testsrc=size=1920x1080:rate=30:duration=6 \
  -c:v libx264 -pix_fmt yuv420p -y "$TMP/raw.mp4" || { echo "FAIL: could not generate input"; exit 1; }
node render/render.mjs --scenario resume-bot --input "$TMP/raw.mp4" \
  --out "$TMP/out" --no-tts > "$TMP/render.log" 2>&1 || { echo "FAIL: render failed"; cat "$TMP/render.log"; exit 1; }
CLIP="$TMP/out/resume-bot-$(date +%F).mp4"
MANIFEST="$TMP/out/resume-bot-$(date +%F).manifest.json"

expect_refuse "X refuses (manual only)" "MANUAL ONLY" \
  node post/post.mjs --platform x --file "$CLIP"
expect_refuse "Reddit refuses (no auto-poster)" "no auto-poster" \
  node post/post.mjs --platform reddit --file "$CLIP"

# Scratch accounts (Instagram ready + configured, fake token) so the
# account gate passes and the LATER gates are what gets tested.
sed -e 's/status: pending/status: ready/' -e 's/status: existing/status: ready/' -e 's/configured: false/configured: true/' accounts.yaml > "$TMP/accounts.yaml"
export SHOWCASE_ACCOUNTS_FILE="$TMP/accounts.yaml"
export IG_ACCESS_TOKEN=fake-token-for-test
export IG_USER_ID=fake-user-id

expect_refuse "unapproved clip refuses" "not approved" \
  node post/post.mjs --platform instagram --file "$CLIP"
expect_refuse "missing file refuses" "no such file" \
  node post/post.mjs --platform instagram --file "$TMP/nope.mp4"

# Approve the manifest, then the account gate must fire (real config: all pending).
unset SHOWCASE_ACCOUNTS_FILE IG_ACCESS_TOKEN IG_USER_ID
node -e "const fs=require('fs');const p=process.argv[1];const m=JSON.parse(fs.readFileSync(p,'utf8'));m.approved=true;m.public_url='https://sanremes-website.vercel.app/clips/x.mp4';fs.writeFileSync(p,JSON.stringify(m,null,2));" "$MANIFEST"
expect_refuse "approved clip still refuses: Instagram exists but unconfigured" "existing" \
  node post/post.mjs --platform instagram --file "$CLIP" --check
expect_refuse "approved clip still refuses: YouTube not created" "not-created" \
  node post/post.mjs --platform youtube --file "$CLIP" --check
expect_refuse "approved clip still refuses: LinkedIn unconfigured" "not configured" \
  node post/post.mjs --platform linkedin --file "$CLIP" --check

# Scratch accounts again: Instagram ready + configured. Dry-run must
# preview the exact steps without posting.
export SHOWCASE_ACCOUNTS_FILE="$TMP/accounts.yaml"
export IG_ACCESS_TOKEN=fake-token-for-test
export IG_USER_ID=fake-user-id
DRY=$(node post/post.mjs --platform instagram --file "$CLIP" --dry-run 2>&1) \
  && echo "$DRY" | grep -q "DRY RUN" && echo "$DRY" | grep -q "media_publish" \
  && echo "PASS: dry-run previews the Instagram steps" \
  || { echo "FAIL: dry-run did not preview the Instagram steps: $DRY"; FAIL=1; }
unset SHOWCASE_ACCOUNTS_FILE IG_ACCESS_TOKEN IG_USER_ID

# Scratch accounts: LinkedIn ready + configured. A carousel manifest must
# refuse (PDF carousels are posted by hand — no document uploader is built).
cp "$CLIP" "$TMP/car-clip.mp4"
node -e "const fs=require('fs');const m={scenario:'placement-bots-carousel',title:'x',input:'x',output:process.argv[1],width:1080,height:1920,duration_seconds:6,fit:'crop',captions:{source:'scenario',file:'x'},tts:{used:null,engine:null},public_url:null,approved:true,created_at:new Date().toISOString()};fs.writeFileSync(process.argv[1].replace(/\.mp4$/,'.manifest.json'),JSON.stringify(m,null,2));" "$TMP/car-clip.mp4"
sed 's/status: existing/status: ready/; s/configured: false/configured: true/' accounts.yaml > "$TMP/accounts-li.yaml"
export SHOWCASE_ACCOUNTS_FILE="$TMP/accounts-li.yaml"
export LINKEDIN_ACCESS_TOKEN=fake-token-for-test
export LINKEDIN_PERSON_URN=urn:li:person:fake
expect_refuse "carousel manifest refuses on LinkedIn" "carousel" \
  node post/post.mjs --platform linkedin --file "$TMP/car-clip.mp4"
unset SHOWCASE_ACCOUNTS_FILE LINKEDIN_ACCESS_TOKEN LINKEDIN_PERSON_URN

# Record control refuses cleanly with no OBS here (no display, no obsws-cli).
if bash record/record.sh status > "$TMP/rec-status.log" 2>&1; then
  echo "FAIL: record.sh status exited 0 with no OBS installed"; FAIL=1
else
  grep -qi "obsws-cli is not on PATH" "$TMP/rec-status.log" \
    && echo "PASS: record.sh refuses without obsws-cli" \
    || { echo "FAIL: record.sh refusal message wrong"; cat "$TMP/rec-status.log"; FAIL=1; }
fi

exit $FAIL
