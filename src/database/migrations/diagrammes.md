# Databasediagrammer

PostgreSQL er vores primære database. MongoDB og Neo4j er alternative designs.

shift + cmd + v = viser diagrammerne

## 1. PostgreSQL (ERD)

```mermaid
erDiagram
  users ||--o{ ratings : "giver"
  movies ||--o{ ratings : "får"
  users ||--o{ watchlist : "har"
  movies ||--o{ watchlist : "er på"
  movies ||--o{ junction_movie_genres : "har"
  genres ||--o{ junction_movie_genres : "bruges i"

  users {
    CHAR(32) user_pk PK
    VARCHAR(50) user_name UK
    VARCHAR(255) user_email UK
    VARCHAR(255) user_password "hashet"
    VARCHAR(10) user_role "admin eller user"
    BIGINT user_created_at
  }

  movies {
    CHAR(32) movie_pk PK
    VARCHAR(255) movie_title
    BIGINT movie_release_year
    TEXT movie_description "valgfri"
    TEXT movie_poster_url "valgfri"
  }

  genres {
    CHAR(32) genre_pk PK
    VARCHAR(100) genre_name UK
  }

  junction_movie_genres {
    CHAR(32) movie_fk PK, FK
    CHAR(32) genre_fk PK, FK
  }

  watchlist {
    CHAR(32) user_fk PK, FK
    CHAR(32) movie_fk PK, FK
    BIGINT watchlist_added_at
  }

  ratings {
    CHAR(32) rating_pk PK
    CHAR(32) user_fk FK
    CHAR(32) movie_fk FK
    SMALLINT rating "1-5"
  }
```

- `junction_movie_genres` og `watchlist` har sammensatte primærnøgler.
- `ratings` har `UNIQUE (user_fk, movie_fk)`, så en bruger kun kan bedømme en film én gang.

## 2. MongoDB (dokumentdatabase)

Hver boks er en collection. Stregerne viser referencer, som MongoDB ikke håndhæver som foreign keys.

```mermaid
erDiagram
  users ||--o{ ratings : "userId"
  movies ||--o{ ratings : "movieId"
  users ||--o{ watchlist : "userId"
  movies ||--o{ watchlist : "movieId"

  users {
    string _id PK
    string name UK
    string email UK
    string passwordHash
    string role "admin eller user"
    long createdAt
  }

  movies {
    string _id PK
    string title
    int releaseYear
    string description "valgfri"
    string posterUrl "valgfri"
    string[] genres "genrenavne i filmen"
  }

  ratings {
    string _id PK
    string userId "reference til users"
    string movieId "reference til movies"
    int rating "1-5"
  }

  watchlist {
    objectId _id PK
    string userId "reference til users"
    string movieId "reference til movies"
    long addedAt
  }
```

- Genrenavnene ligger i filmen, så film og genrer kan hentes samlet. Genrer uden film kommer ikke med i dette design.
- `ratings` og `watchlist` har egne collections, fordi de kan vokse meget. Begge har et unikt index på `(userId, movieId)`.

## 3. Neo4j (grafdatabase)

Cirklerne er noder, og pilene er relationer. Begge kan have properties.

### Model

```mermaid
graph LR
  U(("<b>User</b><br/>id: STRING, unik<br/>name: STRING, unik<br/>email: STRING, unik<br/>passwordHash: STRING<br/>role: STRING, admin eller user<br/>createdAt: INTEGER"))
  M(("<b>Movie</b><br/>id: STRING, unik<br/>title: STRING<br/>releaseYear: INTEGER<br/>description: STRING, valgfri<br/>posterUrl: STRING, valgfri"))
  G(("<b>Genre</b><br/>id: STRING, unik<br/>name: STRING, unik"))

  U -->|"RATED<br/>id: STRING, unik<br/>rating: INTEGER, 1-5"| M
  U -->|"ON_WATCHLIST<br/>addedAt: INTEGER"| M
  M -->|"HAS_GENRE"| G
```

- `ratings`, `watchlist` og `junction_movie_genres` bliver til relationer i stedet for tabeller. Foreign keys bliver til relationernes start- og slutnode.
- `RATED.id` er `rating_pk`, som API'et bruger til at rette og slette en rating.
- Der må højst være én `RATED`- og én `ON_WATCHLIST`-relation mellem den samme bruger og film. Det sikres med `MERGE` på relationen mellem brugeren og filmen. `id`, `rating` og `addedAt` sættes bagefter med `SET`, og `id` sættes kun, når relationen oprettes.
- Appen kontrollerer, at `rating` er 1-5, og at `role` er `admin` eller `user`.

### Eksempel med data fra seed.sql

Et lille udsnit med to brugere, fire film og filmenes genrer. Kun udvalgte properties og relationer fra brugerne er vist.

```mermaid
graph LR
  alma(("<b>User</b><br/>alma"))
  clara(("<b>User</b><br/>clara"))

  grave(("<b>Movie</b><br/>Grave of the Fireflies<br/>1988"))
  whisper(("<b>Movie</b><br/>Whisper of the Heart<br/>1995"))
  yesterday(("<b>Movie</b><br/>Only Yesterday<br/>1991"))
  spirited(("<b>Movie</b><br/>Spirited Away<br/>2001"))

  crime(("<b>Genre</b><br/>Crime"))
  history(("<b>Genre</b><br/>History"))
  fantasy(("<b>Genre</b><br/>Fantasy"))
  animation(("<b>Genre</b><br/>Animation"))
  biography(("<b>Genre</b><br/>Biography"))

  alma -->|"RATED<br/>rating: 5"| grave
  clara -->|"RATED<br/>rating: 4"| grave
  clara -->|"RATED<br/>rating: 5"| whisper
  alma -->|"ON_WATCHLIST<br/>addedAt: 1791892800000"| yesterday

  grave -->|"HAS_GENRE"| crime
  whisper -->|"HAS_GENRE"| history
  yesterday -->|"HAS_GENRE"| fantasy
  spirited -->|"HAS_GENRE"| fantasy
  spirited -->|"HAS_GENRE"| animation
  spirited -->|"HAS_GENRE"| biography
```

- **Anbefaling ud fra ratings:** alma og clara gav begge "Grave of the Fireflies" mindst 4. Clara gav også "Whisper of the Heart" 5, og alma har ikke bedømt den. Derfor kan den anbefales til alma.
- **Film, der ligner:** "Spirited Away" og "Only Yesterday" har genren Fantasy til fælles.
