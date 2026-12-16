import { Movie } from '../entity/movie.entity';

export type MovieWithAverageRating = Movie & {
  averageRating: number | null;
};

export type PaginatedMovies = {
  data: MovieWithAverageRating[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type RatingAverageRow = {
  moviePk: string;
  averageRating: string;
};