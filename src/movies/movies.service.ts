import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Movie } from './entity/movie.entity';
import { randomUUID } from 'node:crypto';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { Rating } from '../ratings/entity/rating.entity';
import { Genre } from '../genres/entity/genre.entity';

type MovieWithAverageRating = Movie & { averageRating: number | null };

@Injectable()
export class MoviesService {
  constructor(
    @InjectRepository(Movie)
    private readonly moviesRepository: Repository<Movie>,

    @InjectRepository(Rating)
    private readonly ratingRepository: Repository<Rating>,

    @InjectRepository(Genre)
    private readonly genreRepository: Repository<Genre>,
  ) {}

  //------------------ GET all movies ------------------//

  async findAll(): Promise<MovieWithAverageRating[]> {
    const movies = await this.moviesRepository.find({
      relations: {
        genres: true,
      },
      order: {
        movie_title: 'ASC',
      },
    });
    return this.withAverageRatings(movies);
  }

  //------------------ GET movie by id ------------------//

  async findOne(moviePk: string): Promise<MovieWithAverageRating> {
    const movie = await this.findMovieById(moviePk);
    const averageRating = await this.ratingRepository.average('rating', {
      movie: { movie_pk: moviePk },
    });

    return { ...movie, averageRating };
  }

  async findMovieById(moviePk: string): Promise<Movie> {
    const movie = await this.moviesRepository.findOne({
      where: { movie_pk: moviePk },
      relations: {
        genres: true,
      },
    });
    if (!movie) {
      throw new NotFoundException('Filmen blev ikke fundet');
    }
    return movie;
  }

  //------------------ POST new movie by id ------------------//

  async create(dto: CreateMovieDto): Promise<Movie> {
    // Find genren ud fra navnet, så filmen kan kobles til den
    const genre = await this.genreRepository.findOneBy({
      genre_name: dto.genre,
    });
    if (!genre) {
      throw new NotFoundException('Genren blev ikke fundet');
    }

    const movie = this.moviesRepository.create({
      movie_pk: randomUUID().replace(/-/g, ''),
      movie_title: dto.title,
      movie_description: dto.description,
      movie_release_year: dto.release_year.toString(),
      movie_poster_url: dto.poster_url,
      genres: [genre], // Gemmes i junction_movie_genres
    });

    return this.moviesRepository.save(movie);
  }

//------------------ UPDATE movie by id ------------------//

async update(moviePk: string, dto: UpdateMovieDto): Promise<Movie> {
  const movie = await this.findMovieById(moviePk);

  if (typeof dto.release_year === 'number') {
    movie.movie_release_year = dto.release_year.toString();
  }

  if (typeof dto.title === 'string') {
    movie.movie_title = dto.title;
  }

  if (typeof dto.description === 'string') {
    movie.movie_description = dto.description;
  }

  if (typeof dto.poster_url === 'string') {
    movie.movie_poster_url = dto.poster_url;
  }

  // Update genre relation
  if (typeof dto.genre === 'string') {
    const genre = await this.genreRepository.findOneBy({
      genre_name: dto.genre,
    });

    if (!genre) {
      throw new NotFoundException('Genren blev ikke fundet');
    }

    movie.genres = [genre];
  }

  return this.moviesRepository.save(movie);
}

  //------------------ DELETE movie by id ------------------//

  async remove(moviePk: string): Promise<void> {
    const movie = await this.findMovieById(moviePk);
    await this.moviesRepository.remove(movie);
  }

  // ------------------ FILTER movie by genre ------------------//

  async filterByGenre(genre: string): Promise<MovieWithAverageRating[]> {
    const movies = await this.moviesRepository.find({
      where: {
        genres: {
          genre_name: genre,
        },
      },
      relations: {
        genres: true,
      },
      order: {
        movie_title: 'ASC',
      },
    });

    if (movies.length === 0) {
      throw new NotFoundException('Ingen film fundet med denne genre');
    }

    return this.withAverageRatings(movies);
  }

  // ------------------ SEARCH movie by title ------------------//

async searchByTitle(title: string): Promise<MovieWithAverageRating[]> {
  const searchTerm = title.trim();

  if (!searchTerm) {
    throw new BadRequestException('Søgefeltet må ikke være tomt');
  }

  // Use ILIKE for case-insensitive search and pg_trgm extension i pgadmin
  const movies = await this.moviesRepository

    // createQueryBuilder gør så vi kan bruge pg_trgm extension i pgadmin til at søge efter lignende titler
    .createQueryBuilder('movie')

    // leftJoinAndSelect('movie.ratings', 'rating') // inkluderer genres i resultatet
    .leftJoinAndSelect('movie.genres', 'genre')

    // searchTerm så vi kan søge efter film der matcher søgetermen, og fuzzyTerm så vi kan bruge pg_trgm extension til at finde lignende titler
    .where('movie.movie_title ILIKE :searchTerm', {
      searchTerm: `%${searchTerm}%`,
    })

    // threshold på 0.2 gør at vi kun får resultater der ligner søgetermen
    .orWhere('similarity(movie.movie_title, :fuzzyTerm) > :threshold', {
      fuzzyTerm: searchTerm,
      threshold: 0.2,
    })

    // order by similarity score for better results
    .orderBy('similarity(movie.movie_title, :orderTerm)', 'DESC')

    // limit the number of results to 20
    .setParameter('orderTerm', searchTerm)
    .limit(20)
    .getMany();

  if (movies.length === 0) {
    throw new NotFoundException('Ingen film fundet med denne titel');
  }

  return this.withAverageRatings(movies);
}

// --------------- GET average rating for movie -----------//

  private async withAverageRatings(
    movies: Movie[],
  ): Promise<MovieWithAverageRating[]> {
    if (movies.length === 0) return [];

    const moviePks = movies.map((movie) => movie.movie_pk);
    const ratings = await this.ratingRepository
      .createQueryBuilder('rating')
      .select('rating.movie', 'moviePk')
      .addSelect('AVG(rating.rating)', 'averageRating')
      .where('rating.movie = ANY(:moviePks)', { moviePks })
      .groupBy('rating.movie')
      .getRawMany<{ moviePk: string; averageRating: string }>();

    const averages = new Map(
      ratings.map(({ moviePk, averageRating }) => [
        moviePk,
        Number(averageRating),
      ]),
    );

    return movies.map((movie) => ({
      ...movie,
      averageRating: averages.get(movie.movie_pk) ?? null,
    }));
  }
}
