import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { Genre } from '../src/genres/entity/genre.entity';
import { Movie } from '../src/movies/entity/movie.entity';
import { User } from '../src/users/entity/user.entity';

type TestUser = {
  id: string;
  email: string;
  username: string;
  password: string;
  token: string;
};

function requirePrimaryKey(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{32}$/i.test(value)) {
    throw new Error('Expected the API response to contain a 32-character ID');
  }

  return value;
}

describe('MyDRTV API (database e2e)', () => {
  let app: INestApplication | undefined;
  let user: TestUser;
  let otherUser: TestUser;
  let admin: TestUser;
  let fixtureGenre: Genre;
  let fixtureMovie: Movie;
  let createdGenreId: string | undefined;
  let createdMovieId: string | undefined;
  let createdRatingId: string | undefined;
  let createdUserPassword: string | undefined;

  const createdUserIds = new Set<string>();
  const createdUserEmails = new Set<string>();
  const createdGenreIds = new Set<string>();
  const createdMovieIds = new Set<string>();

  const getApp = (): INestApplication => {
    if (!app) {
      throw new Error('The e2e test application has not been initialized');
    }

    return app;
  };

  async function registerUser(makeAdmin = false): Promise<TestUser> {
    const uniqueId = randomUUID();
    const username = `e2e_${uniqueId}`;
    const email = `e2e-${uniqueId}@example.test`;
    const password = 'E2e-Test-Password-123!';
    createdUserEmails.add(email);

    await request(getApp().getHttpServer())
      .post('/auth/signup')
      .send({ username, email, password })
      .expect(201);

    const userRepository = getApp().get(DataSource).getRepository(User);
    const savedUser = await userRepository.findOneByOrFail({
      user_email: email,
    });
    createdUserIds.add(savedUser.user_pk);

    if (makeAdmin) {
      await userRepository.update(
        { user_pk: savedUser.user_pk },
        { user_role: 'admin' },
      );
    }

    const loginResponse = await request(getApp().getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    return {
      id: savedUser.user_pk,
      email,
      username,
      password,
      token: loginResponse.body.access_token,
    };
  }

  const asUser = (testRequest: request.Test) =>
    testRequest.set('Authorization', `Bearer ${user.token}`);
  const asAdmin = (testRequest: request.Test) =>
    testRequest.set('Authorization', `Bearer ${admin.token}`);
  const asOtherUser = (testRequest: request.Test) =>
    testRequest.set('Authorization', `Bearer ${otherUser.token}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    getApp().useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await getApp().init();

    user = await registerUser();
    otherUser = await registerUser();
    admin = await registerUser(true);

    const dataSource = getApp().get(DataSource);
    const genreId = randomUUID().replaceAll('-', '');
    createdGenreIds.add(genreId);
    fixtureGenre = await dataSource.getRepository(Genre).save(
      dataSource.getRepository(Genre).create({
        genre_pk: genreId,
        genre_name: `E2E fixture genre ${randomUUID()}`,
      }),
    );

    const movieId = randomUUID().replaceAll('-', '');
    createdMovieIds.add(movieId);
    fixtureMovie = await dataSource.getRepository(Movie).save(
      dataSource.getRepository(Movie).create({
        movie_pk: movieId,
        movie_title: `E2E fixture movie ${randomUUID()}`,
        movie_release_year: '2024',
        movie_description: 'Temporary movie used by database e2e tests',
        movie_poster_url: 'https://example.test/e2e-poster.jpg',
        genres: [fixtureGenre],
      }),
    );
  });

  afterAll(async () => {
    if (!app) {
      return;
    }

    const dataSource = getApp().get(DataSource);

    try {
      for (const movieId of createdMovieIds) {
        await dataSource.query('DELETE FROM ratings WHERE movie_fk = $1', [
          movieId,
        ]);
        await dataSource.query('DELETE FROM watchlist WHERE movie_fk = $1', [
          movieId,
        ]);
        await dataSource.query(
          'DELETE FROM junction_movie_genres WHERE movie_fk = $1',
          [movieId],
        );
        await dataSource.query('DELETE FROM movies WHERE movie_pk = $1', [
          movieId,
        ]);
      }

      for (const genreId of createdGenreIds) {
        await dataSource.query(
          'DELETE FROM junction_movie_genres WHERE genre_fk = $1',
          [genreId],
        );
        await dataSource.query('DELETE FROM genres WHERE genre_pk = $1', [
          genreId,
        ]);
      }

      for (const userId of createdUserIds) {
        await dataSource.query('DELETE FROM ratings WHERE user_fk = $1', [
          userId,
        ]);
        await dataSource.query('DELETE FROM watchlist WHERE user_fk = $1', [
          userId,
        ]);
        await dataSource.query('DELETE FROM users WHERE user_pk = $1', [
          userId,
        ]);
      }

      for (const email of createdUserEmails) {
        await dataSource.query('DELETE FROM users WHERE user_email = $1', [
          email,
        ]);
      }
    } finally {
      await getApp().close();
    }
  });

  it('serves the public root endpoint', async () => {
    await request(getApp().getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('signs up and logs in using persisted database users', async () => {
    const newUser = await registerUser();

    expect(newUser.id).toMatch(/^[0-9a-f]{32}$/);
    expect(newUser.token).toEqual(expect.any(String));

    await request(getApp().getHttpServer())
      .post('/auth/login')
      .send({ email: newUser.email, password: 'wrong-password' })
      .expect(401);

    await request(getApp().getHttpServer())
      .post('/auth/signup')
      .send({
        username: newUser.username,
        email: newUser.email,
        password: newUser.password,
      })
      .expect(409);

    await request(getApp().getHttpServer())
      .post('/auth/signup')
      .send({ username: '', email: 'invalid', password: 'short' })
      .expect(400);
  });

  it('lists, creates and deletes genres with admin-only access', async () => {
    const genreList = await asAdmin(
      request(getApp().getHttpServer()).get('/genres'),
    ).expect(200);
    expect(genreList.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ genre_pk: fixtureGenre.genre_pk }),
      ]),
    );

    await asUser(request(getApp().getHttpServer()).get('/genres')).expect(403);
    await request(getApp().getHttpServer()).get('/genres').expect(401);

    const genreName = `E2E API genre ${randomUUID()}`;
    const createdGenre = await asAdmin(
      request(getApp().getHttpServer()).post('/genres'),
    )
      .send({ name: genreName })
      .expect(201);
    const genreId = requirePrimaryKey(createdGenre.body.genre_pk);
    createdGenreId = genreId;
    createdGenreIds.add(genreId);

    expect(createdGenre.body.genre_name).toBe(genreName);

    await asUser(request(getApp().getHttpServer()).post('/genres'))
      .send({ name: `E2E forbidden genre ${randomUUID()}` })
      .expect(403);
  });

  it('reads, filters and searches movies from PostgreSQL', async () => {
    const movieList = await asUser(
      request(getApp().getHttpServer()).get('/movies'),
    ).expect(200);
    expect(movieList.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ movie_pk: fixtureMovie.movie_pk }),
      ]),
    );

    const movie = await asUser(
      request(getApp().getHttpServer()).get(
        `/movies/${fixtureMovie.movie_pk}`,
      ),
    ).expect(200);
    expect(movie.body.movie_pk).toBe(fixtureMovie.movie_pk);

    await asUser(
      request(getApp().getHttpServer()).get('/movies/not-a-valid-id'),
    ).expect(400);

    const genreResults = await asUser(
      request(getApp().getHttpServer()).get(
        `/movies/filter-by-genre/${encodeURIComponent(fixtureGenre.genre_name)}`,
      ),
    ).expect(200);
    expect(genreResults.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ movie_pk: fixtureMovie.movie_pk }),
      ]),
    );

    const searchResults = await asUser(
      request(getApp().getHttpServer()).get(
        `/movies/search-by-title/${encodeURIComponent(fixtureMovie.movie_title)}`,
      ),
    ).expect(200);
    expect(searchResults.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ movie_pk: fixtureMovie.movie_pk }),
      ]),
    );
  });

  it('creates, updates and deletes movies with admin-only write access', async () => {
    const movieBody = {
      title: `E2E API movie ${randomUUID()}`,
      description: 'Temporary movie created by a database e2e test',
      genre: fixtureGenre.genre_name,
      release_year: 2025,
      poster_url: 'https://example.test/e2e-api-poster.jpg',
    };

    await asUser(request(getApp().getHttpServer()).post('/movies'))
      .send(movieBody)
      .expect(403);

    const createdMovie = await asAdmin(
      request(getApp().getHttpServer()).post('/movies'),
    )
      .send(movieBody)
      .expect(201);
    const movieId = requirePrimaryKey(createdMovie.body.movie_pk);
    createdMovieId = movieId;
    createdMovieIds.add(movieId);
    expect(createdMovie.body.movie_title).toBe(movieBody.title);

    await asUser(
      request(getApp().getHttpServer()).patch(`/movies/${createdMovieId}`),
    )
      .send({ title: 'Forbidden movie update' })
      .expect(403);

    const updatedTitle = `E2E updated movie ${randomUUID()}`;
    await asAdmin(
      request(getApp().getHttpServer()).patch(`/movies/${createdMovieId}`),
    )
      .send({ title: updatedTitle })
      .expect(200);

    const updatedMovie = await asUser(
      request(getApp().getHttpServer()).get(`/movies/${createdMovieId}`),
    ).expect(200);
    expect(updatedMovie.body.movie_title).toBe(updatedTitle);
  });

  it('creates, reads, updates and deletes ratings with user ownership', async () => {
    const initialRatings = await asUser(
      request(getApp().getHttpServer()).get(
        `/ratings/${fixtureMovie.movie_pk}/ratings`,
      ),
    ).expect(200);
    expect(initialRatings.body).toEqual([]);

    await asUser(
      request(getApp().getHttpServer()).post(
        `/ratings/${fixtureMovie.movie_pk}/ratings`,
      ),
    )
      .send({ rating: 6 })
      .expect(400);

    const createdRating = await asUser(
      request(getApp().getHttpServer()).post(
        `/ratings/${fixtureMovie.movie_pk}/ratings`,
      ),
    )
      .send({ rating: 4 })
      .expect(201);
    createdRatingId = createdRating.body.rating_pk;

    await asUser(
      request(getApp().getHttpServer()).post(
        `/ratings/${fixtureMovie.movie_pk}/ratings`,
      ),
    )
      .send({ rating: 3 })
      .expect(409);

    const ratings = await asUser(
      request(getApp().getHttpServer()).get(
        `/ratings/${fixtureMovie.movie_pk}/ratings`,
      ),
    ).expect(200);
    expect(ratings.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rating_pk: createdRatingId, rating: 4 }),
      ]),
    );

    await asOtherUser(
      request(getApp().getHttpServer()).patch(`/ratings/${createdRatingId}`),
    )
      .send({ rating: 5 })
      .expect(404);

    await asUser(
      request(getApp().getHttpServer()).patch(`/ratings/${createdRatingId}`),
    )
      .send({ rating: 5 })
      .expect(200);

    await asOtherUser(
      request(getApp().getHttpServer()).delete(`/ratings/${createdRatingId}`),
    ).expect(404);

    await asUser(
      request(getApp().getHttpServer()).delete(`/ratings/${createdRatingId}`),
    ).expect(204);
  });

  it('reads, adds and removes watchlist entries in PostgreSQL', async () => {
    const initialWatchlist = await asUser(
      request(getApp().getHttpServer()).get('/watchlist'),
    ).expect(200);
    expect(initialWatchlist.body).toEqual([]);

    await asUser(request(getApp().getHttpServer()).post('/watchlist'))
      .send({ moviePk: 'invalid-id' })
      .expect(400);

    await asUser(request(getApp().getHttpServer()).post('/watchlist'))
      .send({ moviePk: fixtureMovie.movie_pk })
      .expect(201);

    await asUser(request(getApp().getHttpServer()).post('/watchlist'))
      .send({ moviePk: fixtureMovie.movie_pk })
      .expect(409);

    const watchlist = await asUser(
      request(getApp().getHttpServer()).get('/watchlist'),
    ).expect(200);
    expect(watchlist.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ movie_fk: fixtureMovie.movie_pk }),
      ]),
    );

    await asOtherUser(
      request(getApp().getHttpServer()).delete(
        `/watchlist/${fixtureMovie.movie_pk}`,
      ),
    ).expect(404);

    await asUser(
      request(getApp().getHttpServer()).delete(
        `/watchlist/${fixtureMovie.movie_pk}`,
      ),
    ).expect(204);
  });

  it('reads, updates and deletes users and enforces ownership', async () => {
    await asUser(request(getApp().getHttpServer()).get('/users')).expect(403);

    const users = await asAdmin(
      request(getApp().getHttpServer()).get('/users'),
    ).expect(200);
    expect(users.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ user_pk: user.id }),
      ]),
    );

    const ownProfile = await asUser(
      request(getApp().getHttpServer()).get(`/users/${user.id}`),
    ).expect(200);
    expect(ownProfile.body.user_pk).toBe(user.id);

    const ownRole = await asUser(
      request(getApp().getHttpServer()).get(`/users/${user.id}/role`),
    ).expect(200);
    expect(ownRole.text).toBe('user');

    const adminRole = await asAdmin(
      request(getApp().getHttpServer()).get(`/users/${admin.id}/role`),
    ).expect(200);
    expect(adminRole.text).toBe('admin');

    const updatedName = `e2e-renamed-${randomUUID()}`;
    await asUser(
      request(getApp().getHttpServer()).patch(`/users/${user.id}`),
    )
      .send({ name: updatedName })
      .expect(200);

    const updatedProfile = await asUser(
      request(getApp().getHttpServer()).get(`/users/${user.id}`),
    ).expect(200);
    expect(updatedProfile.body.user_name).toBe(updatedName);

    await asUser(
      request(getApp().getHttpServer()).patch(`/users/${otherUser.id}`),
    )
      .send({ name: 'Forbidden update' })
      .expect(403);

    await asAdmin(
      request(getApp().getHttpServer()).patch(`/users/${otherUser.id}`),
    )
      .send({ name: 'Admin updated user' })
      .expect(200);

    await asUser(
      request(getApp().getHttpServer()).patch(`/users/${user.id}/password`),
    )
      .send({ newPassword: 'short' })
      .expect(400);

    await asUser(
      request(getApp().getHttpServer()).patch(
        `/users/${otherUser.id}/password`,
      ),
    )
      .send({ newPassword: 'New-E2e-Password-123!' })
      .expect(403);

    createdUserPassword = 'New-E2e-Password-123!';
    await asUser(
      request(getApp().getHttpServer()).patch(`/users/${user.id}/password`),
    )
      .send({ newPassword: createdUserPassword })
      .expect(200);

    await request(getApp().getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: createdUserPassword })
      .expect(200);

    await asAdmin(
      request(getApp().getHttpServer()).delete(`/users/${otherUser.id}`),
    ).expect(204);

    await asAdmin(
      request(getApp().getHttpServer()).get(`/users/${otherUser.id}`),
    ).expect(404);
  });

  it('deletes API-created movies and genres', async () => {
    expect(createdMovieId).toBeDefined();
    expect(createdGenreId).toBeDefined();

    await asUser(
      request(getApp().getHttpServer()).delete(`/movies/${createdMovieId}`),
    ).expect(403);

    await asAdmin(
      request(getApp().getHttpServer()).delete(`/movies/${createdMovieId}`),
    ).expect(204);

    await asUser(
      request(getApp().getHttpServer()).get(`/movies/${createdMovieId}`),
    ).expect(404);

    await asAdmin(
      request(getApp().getHttpServer()).delete(`/genres/${createdGenreId}`),
    ).expect(204);

    const genres = await asAdmin(
      request(getApp().getHttpServer()).get('/genres'),
    ).expect(200);
    expect(genres.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ genre_pk: createdGenreId }),
      ]),
    );
  });
});
