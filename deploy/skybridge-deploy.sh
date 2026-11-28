#!/usr/bin/env bash
set -euo pipefail

exec 9>/var/lock/skybridge-deploy.lock
flock 9

cd /opt/skybridge
git pull --ff-only
export GIT_SHA="$(git rev-parse --short HEAD)"
docker compose up -d --build --remove-orphans
docker image prune -f
echo "Deployed $GIT_SHA"