import type { DataSource } from 'typeorm';
import { Movie } from '../../../movies/entity/movie.entity';

export async function previewMoviesToNeo4j(dataSource: DataSource) {
  // TypeORM henter hver film sammen med dens genrer via
  // koblingstabellen junction_movie_genres i PostgreSQL.
  const movies = await dataSource.getRepository(Movie).find({
    relations: { genres: true },
  });

  // Genrens id er nøglen. Hvis flere film har samme genre,
  // ender vi stadig med kun én node for genren.
  const genreNodes = new Map<string, { id: string; name: string }>();

  // flatMap samler alle filmenes relationer i én liste.
  // Hver kobling mellem en film og en genre bliver til én relation.
  const relationships = movies.flatMap((movie) =>
    movie.genres.map((genre) => {
      genreNodes.set(genre.genre_pk, {
        id: genre.genre_pk,
        name: genre.genre_name,
      });

      // Relationen går fra filmens node til genrens node.
      // De eksisterende id'er fortæller, hvilke noder den forbinder.
      return {
        type: 'HAS_GENRE',
        movieId: movie.movie_pk,
        genreId: genre.genre_pk,
      };
    }),
  );

  // Demoen returnerer grafen som tre lister, som I kan vise i terminalen.
  return {
    movies: movies.map((movie) => ({
      id: movie.movie_pk,
      title: movie.movie_title,
    })),
    genres: [...genreNodes.values()],
    relationships,
  };
}
