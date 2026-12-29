# E2E-tests med Jest, Supertest og PostgreSQL

E2E-suiten starter den rigtige NestJS `AppModule` og sender HTTP-requests gennem appens controllers, guards, services og TypeORM til PostgreSQL. Ingen services eller databaseforespørgsler mockes.

## Kør testene

Fra projektets rod:

```bash
npm run test:e2e
```

Lokalt kobler kommandoen på den eksisterende PostgreSQL-container fra `mydrtv-dev` via `DB_HOST` og `DB_PUBLISH_PORT` i `.env.development.local` (`DB_PUBLISH_PORT` vælges før containerporten `DB_PORT`). Den bruger samme `DB_DATABASE` som den lokale app, så film, genrer og konti er de samme som i Docker-stakken.

CI bruger sin egen midlertidige PostgreSQL-service og kører testene direkte med `npm run test:e2e:ci`.

Testene kræver:

- `E2E_TEST_DB_NAME` er identisk med `DB_DATABASE`.
- Databaseværten er `localhost`, `127.0.0.1` eller `::1`; testen afviser andre værter.
- Schema og eksempeldata er allerede indlæst i Docker-databasen. TypeORM kører med `synchronize: false`.
- PostgreSQL har `pg_trgm`-udvidelsen, som filmtitelsøgningen bruger. Seedscriptet opretter den, hvis den mangler.

## Testdata og oprydning

Testen opretter brugere via signup/login og egne film- og genre-fixtures med unikke ID'er. Den ændrer kun roller på sine egne brugere. Efter testen slettes kun de registrerede test-ID'er og tilhørende ratings/watchlist-poster. Den læser de eksisterende film- og genredata uden at ændre dem.

Testens lokale værts- og databasenavnskontrol er ekstra sikkerhed. Kør kun e2e-tests mod den lokale Docker-database, aldrig mod produktion.

## Dækkede endpoints

| Område | Metode og path |
|---|---|
| App | `GET /` |
| Auth | `POST /auth/signup`, `POST /auth/login` |
| Genres | `GET /genres`, `POST /genres`, `DELETE /genres/:id` |
| Movies | `GET /movies`, `GET /movies/:id`, `GET /movies/filter-by-genre/:genre`, `GET /movies/search-by-title/:title`, `POST /movies`, `PATCH /movies/:id`, `DELETE /movies/:id` |
| Ratings | `GET /ratings/:movieId/my-rating`, `POST /ratings/:movieId/ratings`, `PATCH /ratings/:ratingId`, `DELETE /ratings/:ratingId` |
| Users | `GET /users/:id`, `PATCH /users/:id`, `PATCH /users/:id/password`, `DELETE /users/:id` |
| Watchlist | `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:movieId` |

Testene kontrollerer også relevante validerings-, login-, rolle- og ejerskabsscenarier, herunder at en almindelig bruger ikke kan udføre admin-handlinger eller ændre en anden brugers profil.

Supertest kalder NestJS-stier uden `/api`. Nginx tilføjer `/api` på den offentlige server; fx bruger Bruno `http://SERVER-IP/api/movies`, mens e2e-testen kalder `/movies`.
