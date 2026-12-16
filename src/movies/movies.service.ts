import { Injectable, NotFoundException, BadRequestException,} from '@nestjs/common';
import type { MovieWithAverageRating, PaginatedMovies, RatingAverageRow,} from './types/movieTypes';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Movie } from './entity/movie.entity';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { Rating } from '../ratings/entity/rating.entity';
import { Genre } from '../genres/entity/genre.entity';
@Injectable()
export class MoviesService {
  private readonly DEFAULT_LIMIT = 20;
  private readonly MAX_LIMIT = 50;

  constructor(
    @InjectRepository(Movie)
    private readonly moviesRepository: Repository<Movie>,

    @InjectRepository(Rating)
    private readonly ratingRepository: Repository<Rating>,

    @InjectRepository(Genre)
    private readonly genreRepository: Repository<Genre>,
  ) {}

  // ------------------ PAGINATION ------------------ //

  private getPagination(page: number, limit: number) {
    const safePage = Math.max(1, Math.floor(page || 1));

    const safeLimit = Math.min(
      Math.max(1, Math.floor(limit || this.DEFAULT_LIMIT)),
      this.MAX_LIMIT,
    );

    return {
      page: safePage,
      limit: safeLimit,
      skip: (safePage - 1) * safeLimit,
    };
  }

  private async createPaginatedResult(
    movies: Movie[],
    total: number,
    page: number,
    limit: number,
  ): Promise<PaginatedMovies> {
    const moviesWithRatings = await this.withAverageRatings(movies);

    return {
      data: moviesWithRatings,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ------------------ GET ALL MOVIES ------------------ //

  async findAll(
    page = 1,
    limit = 20,
  ): Promise<PaginatedMovies> {
    const pagination = this.getPagination(page, limit);

    const [movies, total] =
      await this.moviesRepository.findAndCount({
        relations: {
          genres: true,
        },
        order: {
          movie_title: 'ASC',
          movie_pk: 'ASC',
        },
        skip: pagination.skip,
        take: pagination.limit,
      });

    return this.createPaginatedResult(
      movies,
      total,
      pagination.page,
      pagination.limit,
    );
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
    page = 1,
    limit = 20,
  ): Promise<PaginatedMovies> {
    const pagination = this.getPagination(page, limit);

    const [movies, total] =
      await this.moviesRepository.findAndCount({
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
          movie_pk: 'ASC',
        },
        skip: pagination.skip,
        take: pagination.limit,
      });

    if (total === 0) {
      throw new NotFoundException(
        'Ingen film fundet med denne genre',
      );
    }

    return this.createPaginatedResult(
      movies,
      total,
      pagination.page,
      pagination.limit,
    );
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
      .addOrderBy('movie.movie_title', 'ASC')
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

  async withAverageRatings(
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
      .getRawMany<RatingAverageRow>();

    const averages = new Map(
      ratings.map(({ moviePk, averageRating }) => [
        moviePk,
        Number(averageRating),
      ]),
    );

    return movies.map((movie) => ({
      movie_pk: movie.movie_pk,
      movie_title: movie.movie_title,
      movie_release_year: movie.movie_release_year,
      movie_description: movie.movie_description,
      movie_poster_url: movie.movie_poster_url,
      genres: movie.genres,
      averageRating:
        averages.get(movie.movie_pk) ?? null,
    }));
  }
}