#!/bin/bash
# Runs once, the first time the Postgres volume is created.
set -e
for db in user_db product_db order_db user_db_test product_db_test order_db_test; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -c "CREATE DATABASE $db;"
done
