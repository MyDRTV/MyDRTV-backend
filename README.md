# MyDRTV

MyDRTV er en filmtjeneste. I appen finder brugere film, giver dem stjerner og gemmer dem på en watchlist. På admin-websitet vedligeholder administratorer filmkataloget.

README'en fører dig fra en tom computer til et kørende system og viser, hvor du finder tingene i koden. Vil du bare prøve MyDRTV, så gå til [Prøv MyDRTV](#10-prøv-mydrtv) nederst.

## Gruppen

| Navn | GitHub | Commit-forbogstav |
|---|---|---|
| Anarikke Cristina Kongsager Larsen | Anla0008 | `A` |
| Lea Mandrup Hejlskov | leamhkea + lh-bbh | `L` |
| Nana Julie Augustine | nanajulieaugustine | `N` |

Projektet består af tre repos under [github.com/MyDRTV](https://github.com/MyDRTV): [`MyDRTV-backend`](https://github.com/MyDRTV/MyDRTV-backend) (NestJS og PostgreSQL), [`MyDRTV-frontend-app`](https://github.com/MyDRTV/MyDRTV-frontend-app) (Expo/React Native) og [`MyDRTV-frontend-web`](https://github.com/MyDRTV/MyDRTV-frontend-web) (Next.js).

## Indhold

1. [Kom i gang lokalt](#1-kom-i-gang-lokalt)
2. [Arkitektur](#2-arkitektur)
3. [Naming conventions og mappestruktur](#3-naming-conventions-og-mappestruktur)
4. [Endpoints](#4-endpoints)
5. [Brugere og roller](#5-brugere-og-roller)
6. [Lav en ændring](#6-lav-en-ændring)
7. [Deployment](#7-deployment)
8. [Sikkerhed](#8-sikkerhed)
9. [Arbejd videre med AI](#9-arbejd-videre-med-ai)
10. [Prøv MyDRTV](#10-prøv-mydrtv)

## 1. Kom i gang lokalt

Du skal bruge Node.js og Docker Desktop. Læg de tre repos i samme mappe, og kør `npm install` i hvert:

```bash
git clone https://github.com/MyDRTV/MyDRTV-backend.git
git clone https://github.com/MyDRTV/MyDRTV-frontend-web.git
git clone https://github.com/MyDRTV/MyDRTV-frontend-app.git
```

### Backend og database

Du får din egen lokale database med eksempeldata. Du skal ikke bruge adgang til serveren.

1. Lav miljøfilerne ud fra skabelonen:

   ```bash
   cd MyDRTV-backend
   cp .env.example .env.development.local
   cp .env.example .env
   ```

2. Udfyld begge filer med de samme værdier. Vælg selv adgangskoderne, og lav en `JWT_SECRET` med `openssl rand -hex 32`. Filerne er i `.gitignore`.

3. Start database, backend, website og nginx i Docker. Første gang opretter databasen tabeller og eksempeldata fra `src/database/migrations/seeds/seed.sql` og en app-konto ud fra `DB_USERNAME` og `DB_PASSWORD`:

   ```bash
   docker compose -p mydrtv-dev --env-file .env.development.local \
     -f docker-compose.yml -f docker-compose.local.yml up -d --build
   ```

   Nu kører websitet på <http://localhost:8080> og API'et på <http://localhost:3000>.

4. Vil du rette i backenden med automatisk genstart, så stop backend-containeren og kør den selv:

   ```bash
   docker compose -p mydrtv-dev stop backend
   npm run start:dev
   ```

   Tjek, at <http://localhost:3000/movies> svarer `401`. Så kører den, og du er bare ikke logget ind.

5. Opret en bruger med `POST /auth/signup` eller i appen. En admin laver du i databasen:

   ```bash
   docker compose -p mydrtv-dev exec db psql -U postgres -d mydrtv \
     -c "UPDATE users SET user_role = 'admin' WHERE user_email = 'din@mail.dk';"
   ```

   Brug de værdier for `POSTGRES_USER` og `DB_DATABASE`, du har valgt.

Stop det hele med `docker compose -p mydrtv-dev down`. Tilføj `-v`, hvis databasen skal starte forfra.

### Website

```bash
cd MyDRTV-frontend-web
npm run dev
```

Åbn <http://localhost:3001>. Websitet finder backenden via `API_URL` og bruger `http://localhost:3000`, hvis den ikke er sat.

### App

```bash
cd MyDRTV-frontend-app
npx expo start
```

Scan QR-koden med Expo Go på telefonen, eller tryk `i` for iOS-simulatoren eller `a` for Android-emulatoren. Telefon og computer skal være på samme netværk.

Appen finder backenden via `EXPO_PUBLIC_API_URL` i `.env`. Den peger på den deployede backend, så appen virker lige efter `git clone`. Vil du bruge din lokale backend fra telefonen, så skriv computerens IP-adresse på netværket, fx `http://192.168.1.20:3000`. `localhost` er telefonen selv. Genstart `npx expo start` bagefter.

API-adressen må gerne stå i `EXPO_PUBLIC_API_URL`. Adgangskoder og hemmelige nøgler hører til på serveren.

## 2. Arkitektur

```
                                          Hetzner-server (Docker)
Mobilapp (Expo Go) ──────────── /api ──┐
App i browser ─► Hetzner /app-1/ ─ /api ──┼─► nginx :80 ─┬─ /api ─► Backend (NestJS) ─► PostgreSQL
Admin i browser ─────────────── / ─────┘              └─ /    ─► Website (Next.js) ─► Backend
```

- **Én backend og én database** deles af app og website.
- **nginx er eneste indgang.** Backend og database kan ikke nås direkte udefra.
- **Next.js kalder backenden fra serveren** (Server Components og Server Actions), så browseren aldrig ser login-tokenet.
- **Teknologivalg:** NestJS giver moduler, guards og DTO-validering. TypeORM og PostgreSQL passer til relationelle data (film, genrer, ratings og watchlist). Expo giver én kodebase til iOS, Android og web.

| Repo | Et kald går gennem |
|---|---|
| Backend | Guards (login og rolle) → Controller (DTO) → Service (logik) → Entity (TypeORM) → PostgreSQL |
| App | Rute → Komponent → Hook → Service → api-klient → Backend |
| Web | Side → Komponent → Service eller Server Action → `apiFetch` → Backend |

## 3. Naming conventions og mappestruktur

| Hvad | Regel | Eksempel |
|---|---|---|
| Variabler og funktioner | camelCase | `handleLogout` |
| Klasser, komponenter og typer | PascalCase | `MoviesService`, `MovieCard` |
| Booleans | `is` eller `has` foran | `isLoading` |
| Tabeller og kolonner | snake_case med tabelnavn som præfiks, `_pk` og `_fk` for nøgler | `movie_title`, `user_fk` |
| Endpoints | små bogstaver, flertal, bindestreg | `/movies/search-by-title/:title` |
| Backend-filer | `<navn>.<type>.ts` | `movies.controller.ts`, `create-movie.dto.ts` |
| App-filer | `<feature>Service.ts`, `<feature>Types.ts`, hooks starter med `use` | `movieService.ts`, `useWatchlist.ts` |
| Web-filer | `<feature>.service.ts`, `<feature>.types.ts` | `movie.service.ts` |
| Imports i app og web | alias `@/` | `@/features/movies/...` |
| Branches | `create/<navn>`, `update/<navn>` | `create/watchlist` |
| Commits | forbogstav og kort beskrivelse på dansk | `L: tilføjet søgning` |

Databasefelter beholder snake_case helt ud i app og web. Tekst, brugeren ser, er på engelsk. Kommentarer i koden er på dansk.

| Repo | Vigtigste mapper i `src/` |
|---|---|
| Backend | `auth/` (guards og decorators), ét modul pr. område: `users/`, `movies/`, `genres/`, `ratings/`, `watchlist/`. Desuden `common/password/` og `database/` (seed) |
| App | `app/` med skærmene, `features/`, `components/`, `services/api/client.ts` (Axios med token) og `services/storage/tokenStorage.ts` |
| Web | `app/` med siderne, `features/`, `components/`, `lib/api.ts` (`apiFetch`) og `proxy.ts` (sender ikke-indloggede til `/auth`) |

Vi bruger Expo Router, så appens ruter følger mappestrukturen i `src/app/`: `(auth)/` er login og signup, `(tabs)/` er de tre faner, og `movies/[id].tsx` er filmsiden. Ruterne er tynde. Koden ligger pr. feature i `features/<navn>/` med `components`, `services`, `types` og i appen `hooks`.

## 4. Endpoints

På serveren ligger alle under `/api`. Alt undtagen signup og login kræver headeren `Authorization: Bearer <token>`.

| Metode | Route | Adgang | Note |
|---|---|---|---|
| POST | `/auth/signup` | Åben | Body: `username`, `email`, `password` (mindst 8 tegn). Giver altid rollen `user` |
| POST | `/auth/login` | Åben | Body: `email`, `password`. Svarer `access_token`, `user_pk`, `user_role` |
| GET | `/users/:id` | user, admin | |
| PATCH | `/users/:id` | Ejeren eller admin | Body: `name`, `email` |
| PATCH | `/users/:id/password` | Kun ejeren | Body: `newPassword` |
| DELETE | `/users/:id` | Ejeren eller admin | `204` |
| GET | `/movies` | user, admin | 20 pr. side: `data`, `total`, `page`, `limit`, `totalPages` |
| GET | `/movies/:id` | user, admin | Med genrer og gennemsnitlig rating |
| GET | `/movies/search-by-title/:title` | user, admin | Liste |
| GET | `/movies/filter-by-genre/:genre` | user, admin | Sider som `/movies` |
| POST | `/movies` | admin | |
| PATCH | `/movies/:id` | admin | |
| DELETE | `/movies/:id` | admin | |
| GET | `/ratings/:movieId/my-rating` | user | Egen rating på filmen |
| POST | `/ratings/:movieId/ratings` | user | Body: `rating` (heltal 1–5) |
| PATCH | `/ratings/:ratingId` | user, egen rating | Body: `rating` |
| DELETE | `/ratings/:ratingId` | user, egen rating | `204` |
| GET | `/watchlist` | user | Egen watchlist |
| POST | `/watchlist` | user | Body: `moviePk` |
| DELETE | `/watchlist/:movieId` | user | |
| GET | `/genres` | admin | Appen finder genrerne ud fra `/movies` |
| POST | `/genres` | admin | |
| DELETE | `/genres/:id` | admin | |

## 5. Brugere og roller

Rollen står i kolonnen `user_role`.

| | `user` | `admin` |
|---|---|---|
| Får rollen | Ved signup | Kun direkte i databasen |
| Logger ind i | Appen | Websitet (andre roller afvises) |
| Se, søge og filtrere film | ✓ | ✓ |
| Rate film og have watchlist | ✓ | |
| Rette og slette egen profil | ✓ | ✓ |
| Oprette, rette og slette film og genrer | | ✓ |
| Rette og slette andre brugere (kun via API) | | ✓ |

## 6. Lav en ændring

1. Lav en branch fra `main`.
2. Skriv koden. En ny feature i backenden starter med `nest g resource <navn>`: tilføj en entity, importér modulet i `AppModule`, og sæt `@Roles(...)` på hvert endpoint. `synchronize` er slået fra, så nye tabeller laves med SQL. I app og web laves en mappe i `src/features/<navn>/` og en tynd rute i `src/app/`.
3. Kør tjekkene:

   | Repo | Tjek |
   |---|---|
   | Backend | `npm run lint`, `npm test`, `npm run test:e2e` (mod din lokale database), `npm run build` |
   | Web | `npm run build` |
   | App | `npx expo lint`, `npx tsc --noEmit`. Installér pakker med `npx expo install <pakke>` |

4. Lav en pull request til `main`. Når den er merget, deployer hvert repo sin egen ændring automatisk efter beståede CI-tjek.

## 7. Deployment

| Del | Hvor |
|---|---|
| Backend, PostgreSQL, website og nginx | Docker på en Hetzner-server |
| Appens webversion | Docker på Hetzner under `/app-1/`; Expo Hosting bruges til preview |
| Den native app | Ikke udgivet. Køres i Expo Go |

**CI/CD:** Pull requests mod `main` kører kvalitetstjek, og et push til `main` deployer kun efter tjekkene er bestået. Backenden kører lint, unit-tests, database-E2E-tests og build. Web-repoet kører Vitest og Next.js-build. App-repoet kører lint, unit-tests, typecheck og Expo-web-export. Hvert workflow henter den præcise revision, der bestod tjekkene, og bygger kun sin egen Compose-service. Frontendens database-E2E-tests køres lokalt mod Docker-testdatabasen; de indgår ikke i appens GitHub-workflow.

**App:** Webversionen kalder en API-rute på Expo-serveren, som sender videre til backenden via `MYDRTV_API_URL`. Den er sat i Expo-projektets `preview`-miljø.

```bash
npx expo export --platform web
npx eas-cli@latest deploy --environment preview   # --prod giver en fast adresse
```

## 8. Sikkerhed

- **Login:** Adgangskoden sammenlignes med en bcrypt-hash (12 runder), og svaret er et JWT, der udløber efter et døgn. Forkert email og forkert adgangskode giver samme `401`.
- **Token:** Appen gemmer det i `expo-secure-store`. Websitet og appens webversion gemmer det i en `httpOnly`, `SameSite=Lax`-cookie.
- **Authentication:** `JwtAuthGuard` er global, så alt er lukket, undtagen endpoints med `@Public()` (signup og login).
- **Authorization:** `RolesGuard` slår rollen op i databasen ved hvert kald. Ret og slet af en bruger kræver, at man er ejeren eller admin. Ratings kan kun ændres af den, der har lavet dem.
- **Input:** DTO'er valideres med `class-validator`, og ukendte felter afvises, så fx `user_role` ikke kan sendes med. TypeORM bruger parametriserede forespørgsler.
- **CORS:** Backenden tillader kun origins fra `CORS_ORIGIN`; production-compose har `http://46.62.252.6` som eksplicit standard. Angiv origins uden sti.
- **Login-rate-limit:** `POST /auth/login` begrænses til 10 forsøg pr. IP pr. minut (`AUTH_LOGIN_RATE_LIMIT`). Begrænsningen bruger backendens in-memory storage og passer til den nuværende single-instance deployment.
- **Data:** `user_password` hentes aldrig med (`select: false`). Databasen kan kun nås fra serveren, og backenden logger ind med en app-konto uden superbrugerrettigheder. Hemmeligheder ligger i `.env` og ikke i git.
- **Kendte begrænsninger:** Kun HTTP, ingen HTTPS. Derfor er `Secure` endnu ikke sat på web-login-cookien; slå det til sammen med HTTPS før login håndteres over et offentligt netværk. Ingen refresh-token.

## 9. Arbejd videre med AI

Vi har brugt **Claude Code** og **Codex** i terminalen til at skrive og rette kode på tværs af filerne i et repo. Begge bruges på samme måde.

Start værktøjet i roden af det repo, du arbejder i. Det læser repoets instruktionsfil, og du kan give det denne README som kontekst.

| Repo | Fil | Indhold |
|---|---|---|
| App | `AGENTS.md` | Slå op i Expo-dokumentationen for den version, appen bruger, i stedet for at gætte. Brug Expo Router og `npx expo install`, og ret aldrig i `ios/` eller `android/` |
| App | `.claude/settings.json` | Slår Expos officielle Claude-plugin til |
| Backend | `AGENTS.md` | Brug NestJS' dokumentation (`docs.nestjs.com/llms.txt`), og tjek Nests egne pakker, før du tilføjer et nyt bibliotek |
| Web | – | Giv agenten afsnit 2 og 3 som kontekst |

**Sådan kvalitetssikrer vi AI-kode:**

1. Agenten arbejder på en branch, aldrig direkte på `main`.
2. Opgaven beskrives præcist med repo, filer og et eksisterende eksempel at følge.
3. Vi læser hele diffen. Alt, der committes, skal vi selv kunne forklare.
4. Vi kører tjekkene fra afsnit 6 og tester featuren, også med forkert rolle og uden login.
5. Pull request til `main`. CI kører lint, tests og build i backenden og deployer kun, hvis alt er grønt. E2e-testene har fx fanget, at en oprydning fjernede ejerskabstjekket på brugere, før fejlen nåede serveren.

## 10. Prøv MyDRTV

### Demokonti

| Konto | Email | Adgangskode | Bruges i |
|---|---|---|---|
| Almindelig bruger | `user@mail.com` | `password` | Appen |
| Administrator | `admin@mail.com` | `password` | Admin-websitet |

Begge er demokonti, som kun er oprettet til afprøvning. Du kan også oprette din egen bruger i appen.

### Sådan prøver du appen

Appen kører i browseren, også på en telefon. Du skal ikke installere noget.

1. Åbn <http://46.62.252.6/app-1/>.
2. Log ind med demobrugeren, eller tryk **Sign up** og opret din egen.
3. Under **Movies** kan du søge på titel og filtrere på genre. Tryk på en film for at se beskrivelse og gennemsnitlig rating.
4. På filmsiden kan du give filmen 1–5 stjerner og gemme den på din watchlist. Du kan ændre eller fjerne din rating igen.
5. Under **My watchlist** ser du dine gemte film.
6. Under **My profile** kan du rette navn, email og adgangskode, logge ud eller slette din konto.

### Sådan prøver du admin-websitet

Websitet er kun for administratorer. Andre brugere bliver afvist ved login.

1. Åbn <http://46.62.252.6/>.
2. Log ind med administrator-kontoen.
3. Under **Movies** kan du se og søge i filmkataloget. På hvert filmkort kan du åbne **Edit movie** og rette eller slette filmen.
4. Under **Create new movie** opretter du en ny film. Her kan du også oprette og slette genrer.

En film, du opretter på websitet, kan ses i appen med det samme.
