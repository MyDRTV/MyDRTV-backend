import type { MovieWithAverageRating } from '../../movies/types/movieTypes';
import type { Watchlist } from '../entity/watchlist.entity';

export type WatchlistWithMovieRating = Watchlist & {
  movie: MovieWithAverageRating;
};
