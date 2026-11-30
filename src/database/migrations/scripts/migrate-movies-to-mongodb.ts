
import { DataSource } from 'typeorm';
import { Movie } from '../../../movies/entity/movie.entity';

export async function migrateMovies(
  dataSource: DataSource,
  mongoDb: any
) {
  const movieRepository = dataSource.getRepository(Movie);

  const movies = await movieRepository.find({
    relations: {
      genres: true,
    },
  });

  for (const movie of movies) {
    const document = {
      _id: movie.movie_pk,
      title: movie.movie_title,
      releaseYear: movie.movie_release_year,
      description: movie.movie_description,
      posterUrl: movie.movie_poster_url,
      genres: movie.genres
        .map((genre) => genre.genre_name)
        .sort(),
    };

    await mongoDb.collection('movies').replaceOne(
      { _id: document._id },
      document,
      { upsert: true }
    );
  }
}
