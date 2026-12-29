import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { Repository } from 'typeorm';
import { Movie } from '../movies/entity/movie.entity';
import { User } from '../users/entity/user.entity';
import { Rating } from './entity/rating.entity';
import { RatingsService } from './ratings.service';

describe('RatingsService', () => {
  let service: RatingsService;
  let ratings: jest.Mocked<
    Pick<Repository<Rating>, 'findOne' | 'save' | 'createQueryBuilder'>
  > & {
    create: jest.Mock<Rating, [Partial<Rating>]>;
  };
  let users: jest.Mocked<Pick<Repository<User>, 'findOne'>>;

  const query = () => ({
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
    delete: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
  });

  beforeEach(async () => {
    const createRating = jest.fn<Rating, [Partial<Rating>]>(
      (value) => value as Rating,
    );
    ratings = {
      findOne: jest.fn(),
      create: createRating,
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    users = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RatingsService,
        { provide: getRepositoryToken(Rating), useValue: ratings },
        { provide: getRepositoryToken(User), useValue: users },
      ],
    }).compile();
    service = module.get(RatingsService);
  });

  it('creates a rating for an existing user', async () => {
    const user = { user_pk: 'user-1' } as User;
    const movie = { movie_pk: 'movie-1' } as Movie;
    users.findOne.mockResolvedValue(user);
    ratings.findOne.mockResolvedValue(null);
    ratings.save.mockImplementation(async (value) => value as Rating);

    await expect(service.create(movie, 'user-1', 4)).resolves.toMatchObject({
      moviePk: 'movie-1',
      userId: 'user-1',
      rating: 4,
      rating_pk: expect.any(String),
    });
    expect(ratings.save).toHaveBeenCalled();
  });

  it('rejects missing users and duplicate ratings', async () => {
    users.findOne.mockResolvedValue(null);
    await expect(
      service.create({ movie_pk: 'movie-1' } as Movie, 'missing', 4),
    ).rejects.toBeInstanceOf(NotFoundException);

    users.findOne.mockResolvedValue({ user_pk: 'user-1' } as User);
    ratings.findOne.mockResolvedValue({ rating_pk: 'existing' } as Rating);
    await expect(
      service.create({ movie_pk: 'movie-1' } as Movie, 'user-1', 4),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('looks up a rating by movie and user', async () => {
    const found = { rating_pk: 'rating-1', rating: 5 } as Rating;
    ratings.findOne.mockResolvedValue(found);
    await expect(service.findRatingByUser('movie-1', 'user-1')).resolves.toBe(
      found,
    );
    expect(ratings.findOne).toHaveBeenCalledWith({
      where: {
        movie: { movie_pk: 'movie-1' },
        user: { user_pk: 'user-1' },
      },
      select: { rating_pk: true, rating: true },
    });
  });

  it('updates or deletes only a matching rating and reports missing records', async () => {
    const updateQuery = query();
    updateQuery.execute.mockResolvedValue({ affected: 1 });
    ratings.createQueryBuilder.mockReturnValue(updateQuery as never);
    await expect(
      service.updateRating('rating-1', 'user-1', 3),
    ).resolves.toEqual({ rating_pk: 'rating-1', rating: 3 });
    expect(updateQuery.where).toHaveBeenCalledWith(
      'rating_pk = :ratingPk AND user_fk = :userPk',
      { ratingPk: 'rating-1', userPk: 'user-1' },
    );

    const deleteQuery = query();
    deleteQuery.execute.mockResolvedValue({ affected: 0 });
    ratings.createQueryBuilder.mockReturnValue(deleteQuery as never);
    await expect(
      service.deleteRating('rating-1', 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
