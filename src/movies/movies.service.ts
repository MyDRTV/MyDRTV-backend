
import {Injectable, NotFoundException, BadRequestException,} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Movie } from './entity/movie.entity';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { Rating } from '../ratings/entity/rating.entity';
import { Genre } from '../genres/entity/genre.entity';

type MovieWithAverageRating = Movie & {
  averageRating: number | null;
};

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

  // ------------------ GET ALL MOVIES ------------------ //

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

  // ------------------ GET MOVIE BY ID ------------------ //

  async findOne(moviePk: string): Promise<MovieWithAverageRating> {
    const movie = await this.findMovieById(moviePk);

    const moviesWithRating = await this.withAverageRatings([movie]);

    return moviesWithRating[0];
  }

  async findMovieById(moviePk: string): Promise<Movie> {
    const movie = await this.moviesRepository.findOne({
      where: {
        movie_pk: moviePk,
      },
      relations: {
        genres: true,
      },
    });

    if (!movie) {
      throw new NotFoundException('Filmen blev ikke fundet');
    }

    return movie;
  }

  // ------------------ CREATE MOVIE ------------------ //

  async create(dto: CreateMovieDto): Promise<Movie> {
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
      genres: [genre],
    });

    return this.moviesRepository.save(movie);
  }

  // ------------------ UPDATE MOVIE ------------------ //

  async update(
    moviePk: string,
    dto: UpdateMovieDto,
  ): Promise<Movie> {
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

  // ------------------ DELETE MOVIE ------------------ //

  async remove(moviePk: string): Promise<void> {
    const movie = await this.findMovieById(moviePk);

    await this.moviesRepository.remove(movie);
  }

  // ------------------ FILTER MOVIES BY GENRE ------------------ //

  async filterByGenre(
    genre: string,
  ): Promise<MovieWithAverageRating[]> {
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
      throw new NotFoundException(
        'Ingen film fundet med denne genre',
      );
    }

    return this.withAverageRatings(movies);
  }

  // ------------------ SEARCH MOVIES BY TITLE ------------------ //

  async searchByTitle(
    title: string,
  ): Promise<MovieWithAverageRating[]> {
    const searchTerm = title.trim();

    if (!searchTerm) {
      throw new BadRequestException(
        'Søgefeltet må ikke være tomt',
      );
    }

    const movies = await this.moviesRepository
      .createQueryBuilder('movie')
      .leftJoinAndSelect('movie.genres', 'genre')
      .where(
        'movie.movie_title ILIKE :searchTerm OR movie.movie_title % :fuzzyTerm',
        {
          searchTerm: `%${searchTerm}%`,
          fuzzyTerm: searchTerm,
        },
      )
      .orderBy(
        'similarity(movie.movie_title, :orderTerm)',
        'DESC',
      )
      .setParameter('orderTerm', searchTerm)
      .limit(20)
      .getMany();

    if (movies.length === 0) {
      throw new NotFoundException(
        'Ingen film fundet med denne titel',
      );
    }

    return this.withAverageRatings(movies);
  }

  // ------------------ GET AVERAGE RATINGS ------------------ //

  private async withAverageRatings(
    movies: Movie[],
  ): Promise<MovieWithAverageRating[]> {
    if (movies.length === 0) {
      return [];
    }

    const moviePks = movies.map(
      (movie) => movie.movie_pk,
    );

    const ratings = await this.ratingRepository
      .createQueryBuilder('rating')
      .select('rating.movie', 'moviePk')
      .addSelect('AVG(rating.rating)', 'averageRating')
      .where('rating.movie IN (:...moviePks)', {
        moviePks,
      })
      .groupBy('rating.movie')
      .getRawMany<{
        moviePk: string;
        averageRating: string;
      }>();

    const averages = new Map(
      ratings.map(({ moviePk, averageRating }) => [
        moviePk,
        Number(averageRating),
      ]),
    );

    return movies.map((movie) => ({
      ...movie,
      averageRating:
        averages.get(movie.movie_pk) ?? null,
    }));
  }
}
