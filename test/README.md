# E2E-tests med Jest, Supertest og PostgreSQL

E2E-suiten starter den rigtige NestJS `AppModule` og sender HTTP-requests gennem appens controllers, guards, services og TypeORM til PostgreSQL. Ingen services eller databaseforespørgsler mockes.

## Kør testene

Fra projektets rod:

```bash
npm run test:e2e
```

Jest kører sekventielt mod databasen i `.env.development.local`. I testtilstand bruges `DB_HOST`, hvis den er sat, ellers `127.0.0.1`. Porten vælges fra `DB_PORT`, derefter `DB_PUBLISH_PORT`, ellers `5432`.

Testen kræver:

- `DB_DATABASE` peger på testdatabasen.
- `E2E_TEST_DB_NAME` er sat til præcis samme databasenavn.
- Databaseværten er `localhost`, `127.0.0.1` eller `::1`; testen afviser andre værter.
- Databasens schema er oprettet. TypeORM kører med `synchronize: false`. `src/database/migrations/seeds/seed.sql` beskriver schema og eksempeldata.
- PostgreSQL har `pg_trgm`-udvidelsen, som filmtitelsøgningen bruger. Seedscriptet opretter den, hvis den mangler.

## Testdata og oprydning

Testen opretter brugere via signup/login og egne film- og genre-fixtures med unikke ID'er. Den ændrer kun roller på sine egne brugere. Efter testen slettes kun de registrerede test-ID'er og tilhørende ratings/watchlist-poster. Den læser eksisterende film/genre-data ikke-destruktivt.

Brug aldrig produktionsdatabasens credentials i `.env.development.local`. Testens lokale værtskontrol er en ekstra sikkerhed, ikke en erstatning for at kontrollere databaseværdierne.

## Dækkede endpoints

| Område | Metode og path |
|---|---|
| App | `GET /` |
| Auth | `POST /auth/signup`, `POST /auth/login` |
| Genres | `GET /genres`, `POST /genres`, `DELETE /genres/:id` |
| Movies | `GET /movies`, `GET /movies/:id`, `GET /movies/filter-by-genre/:genre`, `GET /movies/search-by-title/:title`, `POST /movies`, `PATCH /movies/:id`, `DELETE /movies/:id` |
| Ratings | `GET /ratings/:movieId/ratings`, `POST /ratings/:movieId/ratings`, `PATCH /ratings/:ratingId`, `DELETE /ratings/:ratingId` |
| Users | `GET /users`, `GET /users/:id`, `GET /users/:id/role`, `PATCH /users/:id`, `PATCH /users/:id/password`, `DELETE /users/:id` |
| Watchlist | `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:movieId` |

Testene kontrollerer også relevante validerings-, login-, rolle- og ejerskabsscenarier, herunder at en almindelig bruger ikke kan udføre admin-handlinger eller ændre en anden brugers profil.

Supertest kalder NestJS-stier uden `/api`. Nginx tilføjer `/api` på den offentlige server; fx bruger Bruno `http://SERVER-IP/api/movies`, mens e2e-testen kalder `/movies`.
