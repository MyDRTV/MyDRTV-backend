
import {Injectable, ConflictException, NotFoundException,} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Watchlist } from './entity/watchlist.entity';
import { MoviesService } from '../movies/movies.service';
import type { WatchlistWithMovieRating } from './types/watchlistTypes';

@Injectable()
export class WatchlistService {
  constructor(
    @InjectRepository(Watchlist)
    private readonly watchlistRepository: Repository<Watchlist>,
    private readonly moviesService: MoviesService,
  ) {}

  // ------------------ GET WATCHLIST BY USER ------------------ //

  async findByUser(
    userPk: string,
  ): Promise<WatchlistWithMovieRating[]> {
    const watchlist = await this.watchlistRepository.find({
      where: { user_fk: userPk },
      relations: {
        movie: {
          genres: true,
        },
      },
      order: { movie_fk: 'ASC' },
    });

    const movies = watchlist.map((entry) => entry.movie);

    const moviesWithRatings = await this.moviesService.withAverageRatings(movies);

    const ratingsMap = new Map(
      moviesWithRatings.map((movie) => [
        movie.movie_pk,
        movie,
      ]),
    );

    return watchlist.map((entry) => ({
      user_fk: entry.user_fk,
      movie_fk: entry.movie_fk,
      user: entry.user,
      watchlist_added_at: entry.watchlist_added_at,
      movie: ratingsMap.get(entry.movie_fk)!,
    }));
  }


  // ------------------ ADD MOVIE TO WATCHLIST ------------------ //

  async addMovie(userPk: string, moviePk: string) {
    const movie = await this.moviesService.findMovieById(moviePk);

    const entry = {
      user_fk: userPk,
      movie_fk: movie.movie_pk,
      watchlist_added_at: Date.now().toString(),
    };

    try {
      await this.watchlistRepository.insert(entry);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        'code' in error.driverError &&
        error.driverError.code === '23505'
      ) {
        throw new ConflictException(
          'The movie is already on your watchlist',
        );
      }

      throw error;
    }

    const [movieWithRating] = await this.moviesService.withAverageRatings([movie]);

    return {
      ...entry,
      movie: movieWithRating,
    };
  }

  // ------------------ DELETE MOVIE FROM WATCHLIST ------------------ //

  async deleteMovieFromWatchlist(
    userPk: string,
    moviePk: string,
  ): Promise<void> {
    const result = await this.watchlistRepository.delete({
      user_fk: userPk,
      movie_fk: moviePk,
    });

    if (result.affected === 0) {
      throw new NotFoundException(
        'The movie was not found on your watchlist',
      );
    }
  }
}
