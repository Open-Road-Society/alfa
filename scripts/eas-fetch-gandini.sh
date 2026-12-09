#!/usr/bin/env bash
# EAS cloud builds: alfa depends on "file:../gandini", which isn't uploaded
# with the project. Before EAS installs dependencies, fetch gandini beside
# alfa and build it. On a Mac with gandini already there, this does nothing.
set -euo pipefail

if [ -d ../gandini ]; then
  echo "gandini: using ../gandini"
  exit 0
fi

if [ -z "${GANDINI_TOKEN:-}" ]; then
  echo "gandini: GANDINI_TOKEN isn't set — add it as an EAS secret" >&2
  exit 1
fi

git clone --depth 1 "https://x-access-token:${GANDINI_TOKEN}@github.com/Open-Road-Society/gandini.git" ../gandini
(cd ../gandini && yarn install --frozen-lockfile && yarn build)
echo "gandini: built at ../gandini"
