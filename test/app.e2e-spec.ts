
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';

import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/auth/guards/roles.guard';

import { GenresController } from '../src/genres/genres.controller';
import { GenresService } from '../src/genres/genres.service';

import { MoviesController } from '../src/movies/movies.controller';
import { MoviesService } from '../src/movies/movies.service';

import { RatingsController } from '../src/ratings/ratings.controller';
import { RatingsService } from '../src/ratings/ratings.service';

import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';

import { WatchlistController } from '../src/watchlist/watchlist.controller';
import { WatchlistService } from '../src/watchlist/watchlist.service';

// ------------------ TEST IDS ------------------ //

const USER_ID = '11111111111111111111111111111111';
const ADMIN_ID = '22222222222222222222222222222222';
const OTHER_USER_ID = '33333333333333333333333333333333';

const MOVIE_ID = '44444444444444444444444444444444';
const RATING_ID = '55555555555555555555555555555555';

// ------------------ MOCK SERVICES ------------------ //

const appService = {
  getHello: jest.fn(() => 'Hello World!'),
};

const authService = {
  signup: jest.fn().mockResolvedValue({
    message: 'Bruger oprettet',
  }),

  login: jest.fn().mockResolvedValue({
    access_token: 'test-token',
  }),
};

const genresService = {
  findAll: jest.fn().mockResolvedValue([]),

  create: jest.fn().mockResolvedValue({
    genre_pk: 'genre-id',
    genre_name: 'Drama',
  }),

  remove: jest.fn().mockResolvedValue(undefined),
};

const moviesService = {
  findAll: jest.fn().mockResolvedValue([]),

  findOne: jest.fn().mockResolvedValue({
    movie_pk: MOVIE_ID,
  }),

  filterByGenre: jest.fn().mockResolvedValue([]),

  searchByTitle: jest.fn().mockResolvedValue([]),

  create: jest.fn().mockResolvedValue({
    movie_pk: MOVIE_ID,
  }),

  update: jest.fn().mockResolvedValue({
    movie_pk: MOVIE_ID,
  }),

  remove: jest.fn().mockResolvedValue(undefined),

  findMovieById: jest.fn().mockResolvedValue({
    movie_pk: MOVIE_ID,
  }),
};

const ratingsService = {
  findByMovie: jest.fn().mockResolvedValue([]),

  create: jest.fn().mockResolvedValue({
    rating_pk: RATING_ID,
  }),

  updateRating: jest.fn().mockResolvedValue({
    rating_pk: RATING_ID,
  }),

  deleteRating: jest.fn().mockResolvedValue(undefined),
};

const usersService = {
  findAll: jest.fn().mockResolvedValue([]),

  findByUserPk: jest.fn(),

  findRoleByUserPk: jest.fn(),

  updateUser: jest.fn().mockResolvedValue({
    message: 'Bruger opdateret',
  }),

  updatePassword: jest.fn().mockResolvedValue({
    message: 'Password opdateret',
  }),

  deleteUser: jest.fn().mockResolvedValue(undefined),
};

const watchlistService = {
  findByUser: jest.fn().mockResolvedValue([]),

  addMovie: jest.fn().mockResolvedValue({
    movie_fk: MOVIE_ID,
  }),

  deleteMovieFromWatchlist: jest.fn().mockResolvedValue(undefined),
};

// ------------------ API TESTS ------------------ //

describe('MyDRTV API (e2e)', () => {
  let app: INestApplication;

  // ------------------ INITIALIZE APP ------------------ //

  beforeAll(async () => {
    const jwtService = {
      verifyAsync: jest.fn(async (token: string) => {
        if (token === 'user-token') {
          return { sub: USER_ID };
        }

        if (token === 'admin-token') {
          return { sub: ADMIN_ID };
        }

        if (token === 'other-user-token') {
          return { sub: OTHER_USER_ID };
        }

        throw new Error('Invalid test token');
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [
        AppController,
        AuthController,
        GenresController,
        MoviesController,
        RatingsController,
        UsersController,
        WatchlistController,
      ],

      providers: [
        { provide: AppService, useValue: appService },
        { provide: AuthService, useValue: authService },
        { provide: GenresService, useValue: genresService },
        { provide: MoviesService, useValue: moviesService },
        { provide: RatingsService, useValue: ratingsService },
        { provide: UsersService, useValue: usersService },
        { provide: WatchlistService, useValue: watchlistService },

        { provide: JwtService, useValue: jwtService },

        RolesGuard,

        {
          provide: APP_GUARD,
          useClass: JwtAuthGuard,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
  });

  // ------------------ RESET MOCKS ------------------ //

  beforeEach(() => {
    jest.clearAllMocks();

    // Simulate users and their roles.
    usersService.findByUserPk.mockImplementation(
      async (userPk: string) => ({
        user_pk: userPk,
        user_role: userPk === ADMIN_ID ? 'admin' : 'user',
      }),
    );
    usersService.findRoleByUserPk.mockImplementation(
      async (userPk: string) => (userPk === ADMIN_ID ? 'admin' : 'user'),
    );
  });

  // ------------------ CLOSE APP ------------------ //

  afterAll(async () => {
    await app.close();
  });

  // ------------------ AUTH HELPERS ------------------ //

  const withUser = (testRequest: request.Test) =>
    testRequest.set('Authorization', 'Bearer user-token');

  const withAdmin = (testRequest: request.Test) =>
    testRequest.set('Authorization', 'Bearer admin-token');

  const withOtherUser = (testRequest: request.Test) =>
    testRequest.set('Authorization', 'Bearer other-user-token');

  // ------------------ APP ------------------ //

  describe('App', () => {
    it('serves the public root endpoint', async () => {
      await request(app.getHttpServer())
        .get('/')
        .expect(200)
        .expect('Hello World!');
    });
  });

  // ------------------ AUTH ------------------ //

  describe('Auth API', () => {
    describe('POST /auth/signup', () => {
      it('should sign up with valid data without a token', async () => {
        await request(app.getHttpServer())
          .post('/auth/signup')
          .send({
            username: 'Nana',
            email: 'nana@example.com',
            password: 'password123',
          })
          .expect(201);

        expect(authService.signup).toHaveBeenCalledWith({
          username: 'Nana',
          email: 'nana@example.com',
          password: 'password123',
        });
      });

      it('should reject invalid signup data', async () => {
        await request(app.getHttpServer())
          .post('/auth/signup')
          .send({
            username: '',
            email: 'not-an-email',
            password: 'short',
          })
          .expect(400);

        expect(authService.signup).not.toHaveBeenCalled();
      });
    });

    describe('POST /auth/login', () => {
      it('should log in with valid data without a token', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'nana@example.com',
            password: 'password123',
          })
          .expect(200);

        expect(response.body).toHaveProperty('access_token');

        expect(authService.login).toHaveBeenCalledWith({
          email: 'nana@example.com',
          password: 'password123',
        });
      });
    });
  });

  // ------------------ GENRES ------------------ //

  describe('Genres API', () => {
    describe('GET /genres', () => {
      it('should list genres for an admin', async () => {
        await withAdmin(
          request(app.getHttpServer()).get('/genres'),
        ).expect(200);

        expect(genresService.findAll).toHaveBeenCalled();
      });

      it('should reject genre listing for a regular user', async () => {
        await withUser(
          request(app.getHttpServer()).get('/genres'),
        ).expect(403);

        expect(genresService.findAll).not.toHaveBeenCalled();
      });

      it('should reject requests without authentication', async () => {
        await request(app.getHttpServer())
          .get('/genres')
          .expect(401);
      });
    });

    describe('POST /genres', () => {
      it('should create a genre for an admin', async () => {
        await withAdmin(
          request(app.getHttpServer()).post('/genres'),
        )
          .send({ name: 'Drama' })
          .expect(201);

        expect(genresService.create).toHaveBeenCalledWith({
          name: 'Drama',
        });
      });

      it('should reject genre creation for a regular user', async () => {
        await withUser(
          request(app.getHttpServer()).post('/genres'),
        )
          .send({ name: 'Drama' })
          .expect(403);

        expect(genresService.create).not.toHaveBeenCalled();
      });
    });

    describe('DELETE /genres/:id', () => {
      it('should delete a genre for an admin', async () => {
        await withAdmin(
          request(app.getHttpServer()).delete('/genres/genre-id'),
        ).expect(204);

        expect(genresService.remove).toHaveBeenCalledWith('genre-id');
      });

      it('should reject genre deletion for a regular user', async () => {
        await withUser(
          request(app.getHttpServer()).delete('/genres/genre-id'),
        ).expect(403);

        expect(genresService.remove).not.toHaveBeenCalled();
      });
    });
  });

  // ------------------ MOVIES ------------------ //

  describe('Movies API', () => {
    describe('GET /movies', () => {
      it('should list movies for an authenticated user', async () => {
        const response = await withUser(
          request(app.getHttpServer()).get('/movies'),
        ).expect(200);

        expect(Array.isArray(response.body)).toBe(true);
        expect(moviesService.findAll).toHaveBeenCalled();
      });
    });

    describe('GET /movies/:id', () => {
      it('should get a movie by id', async () => {
        const response = await withUser(
          request(app.getHttpServer()).get(`/movies/${MOVIE_ID}`),
        ).expect(200);

        expect(response.body).toHaveProperty('movie_pk', MOVIE_ID);
        expect(moviesService.findOne).toHaveBeenCalledWith(MOVIE_ID);
      });

      it('should reject malformed movie ids', async () => {
        await withUser(
          request(app.getHttpServer()).get('/movies/not-an-id'),
        ).expect(400);

        expect(moviesService.findOne).not.toHaveBeenCalled();
      });
    });

    describe('GET /movies/filter-by-genre/:genre', () => {
      it('should filter movies by genre', async () => {
        await withUser(
          request(app.getHttpServer()).get(
            '/movies/filter-by-genre/Drama',
          ),
        ).expect(200);

        expect(moviesService.filterByGenre).toHaveBeenCalledWith(
          'Drama',
        );
      });
    });

    describe('GET /movies/search-by-title/:title', () => {
      it('should search movies by title', async () => {
        await withUser(
          request(app.getHttpServer()).get(
            '/movies/search-by-title/Arrietty',
          ),
        ).expect(200);

        expect(moviesService.searchByTitle).toHaveBeenCalledWith(
          'Arrietty',
        );
      });
    });

    describe('POST /movies', () => {
      it('should create a movie for an admin', async () => {
        const body = {
          title: 'Arrietty',
          description: 'A film description',
          genre: 'Animation',
          release_year: 2010,
          poster_url: 'https://example.com/poster.jpg',
        };

        await withAdmin(
          request(app.getHttpServer()).post('/movies'),
        )
          .send(body)
          .expect(201);

        expect(moviesService.create).toHaveBeenCalledWith(body);
      });

      it('should forbid regular users from creating movies', async () => {
        await withUser(
          request(app.getHttpServer()).post('/movies'),
        )
          .send({ title: 'Film' })
          .expect(403);

        expect(moviesService.create).not.toHaveBeenCalled();
      });
    });

    describe('PATCH /movies/:id', () => {
      it('should update a movie for an admin', async () => {
        await withAdmin(
          request(app.getHttpServer()).patch(`/movies/${MOVIE_ID}`),
        )
          .send({ title: 'Updated title' })
          .expect(200);

        expect(moviesService.update).toHaveBeenCalledWith(
          MOVIE_ID,
          { title: 'Updated title' },
        );
      });

      it('should forbid regular users from updating movies', async () => {
        await withUser(
          request(app.getHttpServer()).patch(`/movies/${MOVIE_ID}`),
        )
          .send({ title: 'Updated title' })
          .expect(403);

        expect(moviesService.update).not.toHaveBeenCalled();
      });
    });

    describe('DELETE /movies/:id', () => {
      it('should delete a movie for an admin', async () => {
        await withAdmin(
          request(app.getHttpServer()).delete(`/movies/${MOVIE_ID}`),
        ).expect(204);

        expect(moviesService.remove).toHaveBeenCalledWith(MOVIE_ID);
      });

      it('should forbid regular users from deleting movies', async () => {
        await withUser(
          request(app.getHttpServer()).delete(`/movies/${MOVIE_ID}`),
        ).expect(403);

        expect(moviesService.remove).not.toHaveBeenCalled();
      });
    });
  });

  // ------------------ RATINGS ------------------ //

  describe('Ratings API', () => {
    describe('GET /ratings/:id/ratings', () => {
      it('should get ratings for a movie', async () => {
        await withUser(
          request(app.getHttpServer()).get(
            `/ratings/${MOVIE_ID}/ratings`,
          ),
        ).expect(200);

        expect(moviesService.findMovieById).toHaveBeenCalledWith(
          MOVIE_ID,
        );

        expect(ratingsService.findByMovie).toHaveBeenCalledWith(
          MOVIE_ID,
        );
      });
    });

    describe('POST /ratings/:id/ratings', () => {
      it('should create a rating for a movie', async () => {
        await withUser(
          request(app.getHttpServer()).post(
            `/ratings/${MOVIE_ID}/ratings`,
          ),
        )
          .send({ rating: 4 })
          .expect(201);

        expect(ratingsService.create).toHaveBeenCalledWith(
          { movie_pk: MOVIE_ID },
          USER_ID,
          4,
        );
      });

      it('should reject ratings outside the 1 to 5 range', async () => {
        await withUser(
          request(app.getHttpServer()).post(
            `/ratings/${MOVIE_ID}/ratings`,
          ),
        )
          .send({ rating: 6 })
          .expect(400);

        expect(ratingsService.create).not.toHaveBeenCalled();
      });

      it('should reject ratings below the 1 to 5 range', async () => {
        await withUser(
          request(app.getHttpServer()).post(
            `/ratings/${MOVIE_ID}/ratings`,
          ),
        )
          .send({ rating: 0 })
          .expect(400);

        expect(ratingsService.create).not.toHaveBeenCalled();
      });
    });

    describe('PATCH /ratings/:id', () => {
      it('should update a rating belonging to the signed-in user', async () => {
        await withUser(
          request(app.getHttpServer()).patch(`/ratings/${RATING_ID}`),
        )
          .send({ rating: 5 })
          .expect(200);

        expect(ratingsService.updateRating).toHaveBeenCalledWith(
          RATING_ID,
          USER_ID,
          5,
        );
      });
    });

    describe('DELETE /ratings/:id', () => {
      it('should delete a rating belonging to the signed-in user', async () => {
        await withUser(
          request(app.getHttpServer()).delete(`/ratings/${RATING_ID}`),
        ).expect(204);

        expect(ratingsService.deleteRating).toHaveBeenCalledWith(
          RATING_ID,
          USER_ID,
        );
      });
    });
  });

  // ------------------ USERS ------------------ //

  describe('Users API', () => {
    describe('GET /users', () => {
      it('should list users for an authenticated user', async () => {
        await withUser(
          request(app.getHttpServer()).get('/users'),
        ).expect(200);

        expect(usersService.findAll).toHaveBeenCalled();
      });
    });

    describe('GET /users/:id', () => {
      it('should get a user by id', async () => {
        await withUser(
          request(app.getHttpServer()).get(`/users/${USER_ID}`),
        ).expect(200);

        expect(usersService.findByUserPk).toHaveBeenCalledWith(
          USER_ID,
        );
      });
    });

    describe('GET /users/:id/role', () => {
      it('should get a user role', async () => {
        await withUser(
          request(app.getHttpServer()).get(
            `/users/${USER_ID}/role`,
          ),
        ).expect(200);

        expect(usersService.findRoleByUserPk).toHaveBeenCalledWith(
          USER_ID,
        );
      });
    });

    describe('PATCH /users/:id', () => {
      it('should update the signed-in user', async () => {
        await withUser(
          request(app.getHttpServer()).patch(`/users/${USER_ID}`),
        )
          .send({ name: 'Nana' })
          .expect(200);

        expect(usersService.updateUser).toHaveBeenCalledWith(
          USER_ID,
          { name: 'Nana' },
        );
      });

      it('should forbid updating another user as a regular user', async () => {
        await withUser(
          request(app.getHttpServer()).patch(
            `/users/${OTHER_USER_ID}`,
          ),
        )
          .send({ name: 'Other user' })
          .expect(403);

        expect(usersService.updateUser).not.toHaveBeenCalled();
      });

      it('should allow an admin to update another user', async () => {
        await withAdmin(
          request(app.getHttpServer()).patch(
            `/users/${OTHER_USER_ID}`,
          ),
        )
          .send({ name: 'Updated user' })
          .expect(200);

        expect(usersService.updateUser).toHaveBeenCalledWith(
          OTHER_USER_ID,
          { name: 'Updated user' },
        );
      });
    });

    describe('PATCH /users/:id/password', () => {
      it('should update the signed-in user password', async () => {
        await withUser(
          request(app.getHttpServer()).patch(
            `/users/${USER_ID}/password`,
          ),
        )
          .send({ newPassword: 'new-password' })
          .expect(200);

        expect(usersService.updatePassword).toHaveBeenCalledWith(
          USER_ID,
          'new-password',
        );
      });

      it('should reject an invalid password body', async () => {
        await withUser(
          request(app.getHttpServer()).patch(
            `/users/${USER_ID}/password`,
          ),
        )
          .send({ password: 'new-password' })
          .expect(400);

        expect(usersService.updatePassword).not.toHaveBeenCalled();
      });
    });

    describe('DELETE /users/:id', () => {
      it('should delete the signed-in user', async () => {
        await withUser(
          request(app.getHttpServer()).delete(`/users/${USER_ID}`),
        ).expect(204);

        expect(usersService.deleteUser).toHaveBeenCalledWith(
          USER_ID,
        );
      });
    });
  });

  // ------------------ WATCHLIST ------------------ //

  describe('Watchlist API', () => {
    describe('GET /watchlist', () => {
      it('should get the signed-in user watchlist', async () => {
        await withUser(
          request(app.getHttpServer()).get('/watchlist'),
        ).expect(200);

        expect(watchlistService.findByUser).toHaveBeenCalledWith(
          USER_ID,
        );
      });
    });

    describe('POST /watchlist', () => {
      it('should add a movie to the signed-in user watchlist', async () => {
        await withUser(
          request(app.getHttpServer()).post('/watchlist'),
        )
          .send({ moviePk: MOVIE_ID })
          .expect(201);

        expect(watchlistService.addMovie).toHaveBeenCalledWith(
          USER_ID,
          MOVIE_ID,
        );
      });

      it('should reject malformed movie ids', async () => {
        await withUser(
          request(app.getHttpServer()).post('/watchlist'),
        )
          .send({ moviePk: 'not-an-id' })
          .expect(400);

        expect(watchlistService.addMovie).not.toHaveBeenCalled();
      });
    });

    describe('DELETE /watchlist/:id', () => {
      it('should remove a movie from the signed-in user watchlist', async () => {
        await withUser(
          request(app.getHttpServer()).delete(
            `/watchlist/${MOVIE_ID}`,
          ),
        ).expect(204);

        expect(
          watchlistService.deleteMovieFromWatchlist,
        ).toHaveBeenCalledWith(USER_ID, MOVIE_ID);
      });
    });
  });

  // ------------------ AUTHENTICATION SECURITY ------------------ //

  describe('Authentication security', () => {
    it('should reject protected endpoints without a bearer token', async () => {
      await request(app.getHttpServer())
        .get('/movies')
        .expect(401);

      expect(moviesService.findAll).not.toHaveBeenCalled();
    });

    it('should reject an invalid bearer token', async () => {
      await request(app.getHttpServer())
        .get('/movies')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(moviesService.findAll).not.toHaveBeenCalled();
    });

    it('should accept a valid user token', async () => {
      await withUser(
        request(app.getHttpServer()).get('/movies'),
      ).expect(200);
    });

    it('should accept a valid admin token', async () => {
      await withAdmin(
        request(app.getHttpServer()).get('/genres'),
      ).expect(200);
    });

    it('should distinguish between user and admin roles', async () => {
      await withOtherUser(
        request(app.getHttpServer()).get('/genres'),
      ).expect(403);

      expect(genresService.findAll).not.toHaveBeenCalled();
    });
  });
});
