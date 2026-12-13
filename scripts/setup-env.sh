#!/usr/bin/env bash
# Creates the root .env and each service .env from the .env.example files, filling in freshly generated
# local-only secrets. Existing .env files are never overwritten. Nothing is committed (.env is git-ignored).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v openssl >/dev/null || { echo "openssl is required"; exit 1; }

if [ -e .env ]; then echo "Root .env already exists; refusing to overwrite. Delete it first to regenerate."; exit 1; fi

PG="$(openssl rand -hex 12)"
JWT="$(openssl rand -hex 32)"
KEY="$(openssl rand -hex 32)"
ADMIN_PW="Admin$(openssl rand -hex 5)1"
CUSTOMER_PW="Cust$(openssl rand -hex 5)1"

fill() { # $1 = example file, $2 = target file
  sed -e "s/CHANGE_ME_LOCAL_PASSWORD/$PG/g" \
      -e "s/^JWT_SECRET=.*/JWT_SECRET=$JWT/" \
      -e "s/^INTERNAL_API_KEY=.*/INTERNAL_API_KEY=$KEY/" \
      -e "s/^SEED_ADMIN_PASSWORD=.*/SEED_ADMIN_PASSWORD=$ADMIN_PW/" \
      -e "s/^SEED_CUSTOMER_PASSWORD=.*/SEED_CUSTOMER_PASSWORD=$CUSTOMER_PW/" "$1" > "$2"
}

fill .env.example .env
for s in user-service product-service order-service; do fill "services/$s/.env.example" "services/$s/.env"; done

echo "Created .env files (not committed to git)."
echo "Demo logins after seeding:"
echo "  admin@shopsphere.local     password: $ADMIN_PW"
echo "  customer@shopsphere.local  password: $CUSTOMER_PW"
echo "These passwords are stored only in .env and services/user-service/.env."
