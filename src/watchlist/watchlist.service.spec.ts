import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { QueryFailedError, Repository } from 'typeorm';
import { MoviesService } from '../movies/movies.service';
import { Movie } from '../movies/entity/movie.entity';
import type { MovieWithAverageRating } from '../movies/types/movieTypes';
import { Watchlist } from './entity/watchlist.entity';
import { WatchlistService } from './watchlist.service';

describe('WatchlistService', () => {
  let service: WatchlistService;
  let watchlist: jest.Mocked<Pick<Repository<Watchlist>, 'find' | 'insert' | 'delete'>>;
  let movies: jest.Mocked<Pick<MoviesService, 'findMovieById' | 'withAverageRatings'>>;

  const createMovieData = () => ({
    movie_pk: 'movie-1',
    movie_title: 'Example',
    movie_release_year: '2020',
    movie_description: null,
    movie_poster_url: null,
    genres: [],
  });

  const createRatedMovie = (
    averageRating: number | null,
  ): MovieWithAverageRating => ({
    ...createMovieData(),
    averageRating,
  });

  beforeEach(async () => {
    watchlist = {
      find: jest.fn(),
      insert: jest.fn(),
      delete: jest.fn(),
    };
    movies = {
      findMovieById: jest.fn(),
      withAverageRatings: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchlistService,
        { provide: getRepositoryToken(Watchlist), useValue: watchlist },
        { provide: MoviesService, useValue: movies },
      ],
    }).compile();
    service = module.get(WatchlistService);
  });

  it('returns the user watchlist with movie ratings', async () => {
    const movieData = createMovieData();
    const movie: Movie = movieData;
    const ratedMovie = createRatedMovie(4);
    watchlist.find.mockResolvedValue([
      { user_fk: 'user-1', movie_fk: 'movie-1', movie } as Watchlist,
    ]);
    movies.withAverageRatings.mockResolvedValue([ratedMovie]);

    await expect(service.findByUser('user-1')).resolves.toEqual([
      { user_fk: 'user-1', movie_fk: 'movie-1', movie: ratedMovie },
    ]);
    expect(movies.withAverageRatings).toHaveBeenCalledWith([movie]);
  });

  it('adds a movie and rejects a duplicate entry', async () => {
    const movieData = createMovieData();
    const movie: Movie = movieData;
    const ratedMovie = createRatedMovie(null);
    movies.findMovieById.mockResolvedValue(movie);
    movies.withAverageRatings.mockResolvedValue([ratedMovie]);

    await expect(
      service.addMovie('user-1', 'movie-1'),
    ).resolves.toMatchObject({
      user_fk: 'user-1',
      movie_fk: 'movie-1',
      movie: ratedMovie,
    });
    expect(watchlist.insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_fk: 'user-1', movie_fk: 'movie-1' }),
    );

    const duplicateError = new QueryFailedError(
      'insert into watchlist',
      [],
      Object.assign(new Error('duplicate'), { code: '23505' }),
    );
    watchlist.insert.mockRejectedValue(duplicateError);
    await expect(
      service.addMovie('user-1', 'movie-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deletes an existing entry and reports an absent entry', async () => {
    watchlist.delete.mockResolvedValue({ affected: 1, raw: [] });
    await expect(
      service.deleteMovieFromWatchlist('user-1', 'movie-1'),
    ).resolves.toBeUndefined();

    watchlist.delete.mockResolvedValue({ affected: 0, raw: [] });
    await expect(
      service.deleteMovieFromWatchlist('user-1', 'movie-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
