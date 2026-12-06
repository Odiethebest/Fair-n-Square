#!/bin/sh
# Runs inside a throwaway container. Tests .githooks/pre-commit (mounted
# read-only at /hook/pre-commit) in a temp repo with a synthetic secret.
set -u
apk add -q git curl >/dev/null

cd /tmp
curl -sSL -o g.tgz https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  g.tgz" | sha256sum -c - || exit 1
tar xzf g.tgz gitleaks && mv gitleaks /usr/local/bin/gitleaks
gitleaks version

git init -q t && cd t
git config user.email test@example.invalid
git config user.name test
mkdir .githooks && cp /hook/pre-commit .githooks/pre-commit && chmod +x .githooks/pre-commit
git config core.hooksPath .githooks

echo "== 1. clean commit"
echo hello > ok.txt && git add ok.txt
if git commit -qm clean; then echo "RESULT clean: committed"; else echo "RESULT clean: BLOCKED (unexpected)"; fi

echo "== 2. synthetic secret (random, generated here, not a real token)"
TOKEN="ghp_$(head -c 400 /dev/urandom | tr -dc 'A-Za-z0-9' | head -c 36)"
printf 'github_token = "%s"\n' "$TOKEN" > leak.txt && git add leak.txt
git commit -qm leak > /tmp/out.txt 2>&1
code=$?
cat /tmp/out.txt
if [ "$code" -ne 0 ]; then echo "RESULT secret: blocked (exit $code)"; else echo "RESULT secret: COMMITTED (unexpected)"; fi
if grep -q "$TOKEN" /tmp/out.txt; then echo "RESULT redaction: token PRINTED"; else echo "RESULT redaction: token not printed"; fi
echo "commits: $(git rev-list --count HEAD)"

echo "== 3. gitleaks missing"
rm /usr/local/bin/gitleaks
git commit -qm leak2 > /tmp/out2.txt 2>&1
code=$?
head -5 /tmp/out2.txt
if [ "$code" -ne 0 ]; then echo "RESULT missing-tool: blocked (exit $code)"; else echo "RESULT missing-tool: COMMITTED (unexpected)"; fi
