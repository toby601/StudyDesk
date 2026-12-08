#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
unset CI
export STUDYDESK_TEAM_ID=ABCDEFGHIJ STUDYDESK_CERT_SHA1=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA STUDYDESK_NOTARY_PROFILE=test
uname(){ echo Darwin; }
security(){ echo "  1) $STUDYDESK_CERT_SHA1 \"${kind:-Developer ID Application}: Test (${owner:-ABCDEFGHIJ})\""; }
xcrun(){ [[ "$*" == 'notarytool history --keychain-profile test' ]] && return "${result:-0}"; return 99; }
check(){
  local expected=$1 actual=0
  set +e
  (set -e; set -- --check; source scripts/build/mac-signed.sh) > /dev/null 2>&1
  actual=$?
  set -e
  [[ "$actual" == "$expected" ]] || { echo "expected $expected got $actual"; exit 1; }
}
check 0
CI=true check 2
STUDYDESK_TEAM_ID=bad check 3
owner=ZZZZZZZZZZ check 4
kind='Apple Development' check 4
result=9 check 9
echo '6 preflight cases passed'
