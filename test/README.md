# E2E-tests med Jest og Supertest

Denne mappe indeholder backendens end-to-end-tests. Testene sender HTTP-requests gennem NestJS-appen med Supertest og kontrollerer, at controllers, routing, guards og DTO-validering opfører sig som forventet.

### Test af backend og API

Backendens API er blevet testet med både **Bruno** og automatiserede tests med **Jest og Supertest**.

Bruno er blevet brugt til manuelt at afprøve de eksisterende API-routes med HTTP-requests og kontrollere, at endpoints fungerer sammen med backendens database.

Med Jest og Supertest er der oprettet automatiserede API-tests, som sender requests gennem NestJS-applikationens rigtige controllers. Her anvendes mockdata og mockede services, så testene kan kontrollere blandt andet HTTP-statuskoder, request-validering, JWT-autentificering, rollebaseret adgangskontrol og håndtering af forskellige requests uden at være afhængige af den faktiske database.

Kombinationen giver både en manuel afprøvning af API'ets funktionalitet og automatiserede tests, der kan genkøres ved fremtidige ændringer i backendens kode.


## Kør testene

Fra projektets rod:

```bash
npm run test:e2e
```

Kør testene sekventielt, hvilket ofte gør output lettere at læse:

```bash
npm run test:e2e -- --runInBand
```

Jest skriver blandt andet antal beståede test suites og tests samt eventuelle fejl. En bestået test vises som `PASS`; ved fejl vises den fejlede test og forskellen mellem det forventede og faktiske resultat.

## Sådan er opsætningen bygget

- `app.e2e-spec.ts` opretter en NestJS-testapp med de rigtige controllers: app, auth, genres, movies, ratings, users og watchlist.
- `jest-e2e.json` konfigurerer Jest til at finde `*.e2e-spec.ts`-filer og oversætte TypeScript med `ts-jest`.
- Supertest sender requests direkte til NestJS-testappens HTTP-server. Der startes ikke en separat server, og der kræves ingen port.
- Appens globale `ValidationPipe` er også slået til i testappen med `transform`, `whitelist` og `forbidNonWhitelisted`, ligesom i `src/main.ts`.
- Den rigtige `JwtAuthGuard` og `RolesGuard` bruges. JWT-verificeringen er dog erstattet af en test-double, der genkender de faste testtokens `user-token`, `admin-token` og `other-user-token`.
- Services er mockede. Det betyder, at testene kontrollerer, at controlleren kalder det rigtige service med de rigtige argumenter, men de læser eller ændrer ikke data i PostgreSQL.

Testene er derfor isolerede fra `.env`, databasen og eksterne services. De verificerer HTTP-kontrakten gennem NestJS-laget, men ikke databaseforespørgsler eller den fulde forretningslogik i services.

## URL-stier i testene

Supertest bruger paths direkte fra NestJS, for eksempel:

```text
GET /movies
GET /ratings/:movieId/ratings
DELETE /watchlist/:movieId
```

Der står ikke `/api` foran i testene. På den offentlige server tilføjer Nginx `/api`-adressen og fjerner prefixet, inden requesten sendes videre til NestJS. I Bruno bruges derfor for eksempel `http://SERVER-IP/api/movies`, mens e2e-testen kalder `/movies`.

## Dækkede endpoints

| Område | Metode og path | Forventet status ved gyldigt kald |
|---|---|---:|
| App | `GET /` | 200 |
| Auth | `POST /auth/signup` | 201 |
| Auth | `POST /auth/login` | 200 |
| Genres | `GET /genres` | 200, admin |
| Genres | `POST /genres` | 201, admin |
| Genres | `DELETE /genres/:id` | 204, admin |
| Movies | `GET /movies` | 200, user eller admin |
| Movies | `GET /movies/:id` | 200, user eller admin |
| Movies | `GET /movies/filter-by-genre/:genre` | 200, user eller admin |
| Movies | `GET /movies/search-by-title/:title` | 200, user eller admin |
| Movies | `POST /movies` | 201, admin |
| Movies | `PATCH /movies/:id` | 200, admin |
| Movies | `DELETE /movies/:id` | 204, admin |
| Ratings | `GET /ratings/:movieId/ratings` | 200, user |
| Ratings | `POST /ratings/:movieId/ratings` | 201, user |
| Ratings | `PATCH /ratings/:ratingId` | 200, user |
| Ratings | `DELETE /ratings/:ratingId` | 204, user |
| Users | `GET /users` | 200, user eller admin |
| Users | `GET /users/:id` | 200, user eller admin |
| Users | `GET /users/:id/role` | 200, user eller admin |
| Users | `PATCH /users/:id` | 200, egen bruger eller admin |
| Users | `PATCH /users/:id/password` | 200, egen bruger |
| Users | `DELETE /users/:id` | 204, user eller admin |
| Watchlist | `GET /watchlist` | 200, user |
| Watchlist | `POST /watchlist` | 201, user |
| Watchlist | `DELETE /watchlist/:movieId` | 204, user |

Testene kontrollerer også fejlscenarier, blandt andet ugyldige film-id’er og ratings, ugyldige request-bodies, manglende eller ugyldigt bearer-token, forkerte roller samt forsøg på at opdatere en anden brugers profil uden admin-adgang.

## Eksempler på test-responses

Services er mockede, så succes-responses bruger faste eksempeldata i stedet for databaseindhold. Blandt andet:

- `GET /` svarer med teksten `Hello World!` og status `200`.
- `POST /auth/signup` svarer med `{ "message": "Bruger oprettet" }` og status `201`.
- `POST /auth/login` svarer med `{ "access_token": "test-token" }` og status `200`.
- Liste-endpoints for genres, movies, ratings, users og watchlist returnerer en tom liste i standardmocken (`[]`).
- Testenes DELETE-kald forventer status `204` og ingen response-body.
- Ugyldig input giver status `400`; manglende eller ugyldigt token giver `401`; utilstrækkelig rolle eller adgang giver `403`.

De faste testtokens er kun til den isolerede testapp. De er ikke rigtige JWT-tokens og kan ikke bruges mod den kørende backend.
