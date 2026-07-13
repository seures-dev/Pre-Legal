#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

docker compose up --build -d

echo "Frontend: http://localhost:3000"
echo "Backend:  http://localhost:8000/api/health"
