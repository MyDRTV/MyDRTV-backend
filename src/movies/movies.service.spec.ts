import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { Repository } from 'typeorm';
import { Genre } from '../genres/entity/genre.entity';
import { Rating } from '../ratings/entity/rating.entity';
import { Movie } from './entity/movie.entity';
import { MoviesService } from './movies.service';

describe('MoviesService', () => {
  let service: MoviesService;
  let movies: jest.Mocked<
    Pick<
      Repository<Movie>,
      'findAndCount' | 'findOne' | 'save' | 'remove' | 'createQueryBuilder'
    >
  > & {
    create: jest.Mock<Movie, [Partial<Movie>]>;
  };
  let ratings: jest.Mocked<Pick<Repository<Rating>, 'createQueryBuilder'>>;
  let genres: jest.Mocked<Pick<Repository<Genre>, 'findOneBy'>>;

  const createMovie = (): Movie => ({
    movie_pk: 'movie-1',
    movie_title: 'Example',
    movie_release_year: '2020',
    movie_description: null,
    movie_poster_url: null,
    genres: [],
  }) as Movie;

  const ratingQuery = (rows: Array<{ moviePk: string; averageRating: string }> = []) => ({
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
  });

  beforeEach(async () => {
    movies = {
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((data: Partial<Movie>) => data as Movie),
      save: jest.fn(),
      remove: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    ratings = { createQueryBuilder: jest.fn() };
    genres = { findOneBy: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MoviesService,
        { provide: getRepositoryToken(Movie), useValue: movies },
        { provide: getRepositoryToken(Rating), useValue: ratings },
        { provide: getRepositoryToken(Genre), useValue: genres },
      ],
    }).compile();
    service = module.get(MoviesService);
  });

  it('paginates movie results and caps the requested limit', async () => {
    const movie = createMovie();
    movies.findAndCount.mockResolvedValue([[movie], 61]);
    ratings.createQueryBuilder.mockReturnValue(ratingQuery() as never);

    await expect(service.findAll(2, 100)).resolves.toMatchObject({
      data: [expect.objectContaining({ movie_pk: 'movie-1', averageRating: null })],
      total: 61,
      page: 2,
      limit: 50,
      totalPages: 2,
    });
    expect(movies.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 50, take: 50 }),
    );
  });

  it('finds a movie with average rating and reports a missing movie', async () => {
    const movie = createMovie();
    movies.findOne.mockResolvedValue(movie);
    ratings.createQueryBuilder.mockReturnValue(
      ratingQuery([{ moviePk: 'movie-1', averageRating: '4.5' }]) as never,
    );

    await expect(service.findOne('movie-1')).resolves.toMatchObject({
      movie_pk: 'movie-1',
      averageRating: 4.5,
    });

    movies.findOne.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a movie using its genre and rejects an unknown genre', async () => {
    const genre = { genre_pk: 'genre-1', genre_name: 'Drama' } as Genre;
    genres.findOneBy.mockResolvedValue(genre);
    movies.save.mockImplementation(async (value) => value as Movie);

    const dto = {
      title: 'Example',
      release_year: 2020,
      description: 'Description',
      poster_url: 'poster',
      genre: 'Drama',
    };
    await expect(service.create(dto)).resolves.toMatchObject({
      movie_title: 'Example',
      movie_release_year: '2020',
      genres: [genre],
    });

    genres.findOneBy.mockResolvedValue(null);
    await expect(service.create(dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates and removes an existing movie', async () => {
    const updateMovie = createMovie();
    movies.findOne.mockResolvedValue(updateMovie);
    movies.save.mockImplementation(async (value) => value as Movie);
    await expect(
      service.update('movie-1', { title: 'Updated', release_year: 2021 }),
    ).resolves.toMatchObject({
      movie_title: 'Updated',
      movie_release_year: '2021',
    });

    const movie = createMovie();
    movies.findOne.mockResolvedValue(movie);
    await expect(service.remove('movie-1')).resolves.toBeUndefined();
    expect(movies.remove).toHaveBeenCalledWith(movie);
  });

  it('filters by genre with pagination and reports an empty result', async () => {
    const movie = createMovie();
    movies.findAndCount.mockResolvedValue([[movie], 1]);
    ratings.createQueryBuilder.mockReturnValue(ratingQuery() as never);
    await expect(service.filterByGenre('Drama')).resolves.toMatchObject({
      total: 1,
      data: [expect.objectContaining({ movie_pk: 'movie-1' })],
    });

    movies.findAndCount.mockResolvedValue([[], 0]);
    await expect(service.filterByGenre('Unknown')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects blank searches and runs parameterized title searches', async () => {
    await expect(service.searchByTitle('  ')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const query = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      setParameter: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([createMovie()]),
    };
    movies.createQueryBuilder.mockReturnValue(query as never);
    ratings.createQueryBuilder.mockReturnValue(ratingQuery() as never);

    await expect(service.searchByTitle(' Example ')).resolves.toHaveLength(1);
    expect(query.where).toHaveBeenCalledWith(
      expect.any(String),
      { searchTerm: '%Example%', fuzzyTerm: 'Example' },
    );
    expect(query.setParameter).toHaveBeenCalledWith('orderTerm', 'Example');
  });

  it('returns no rating query for an empty movie list', async () => {
    await expect(service.withAverageRatings([])).resolves.toEqual([]);
    expect(ratings.createQueryBuilder).not.toHaveBeenCalled();
  });
});
