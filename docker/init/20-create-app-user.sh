#!/bin/sh

#Her oprettes en ny bruger til appen, som kun har adgang til at læse og skrive i databasen. 
#Dette script køres automatisk ved opstart af databsecontaineren.

set -eu

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 \
  --set=app_user="$DB_USERNAME" \
  --set=app_password="$DB_PASSWORD" <<'SQL'
  
BEGIN;

CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password';

GRANT USAGE ON SCHEMA public TO :"app_user";

GRANT SELECT, INSERT, UPDATE, DELETE
  ON ALL TABLES IN SCHEMA public TO :"app_user";

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";

COMMIT;
SQL