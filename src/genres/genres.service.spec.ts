import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { Repository } from 'typeorm';
import { Genre } from './entity/genre.entity';
import { GenresService } from './genres.service';

describe('GenresService', () => {
  let service: GenresService;
  let genres: jest.Mocked<
    Pick<Repository<Genre>, 'find' | 'save' | 'findOne' | 'remove'>
  > & {
    create: jest.Mock<Genre, [Partial<Genre>]>;
  };

  beforeEach(async () => {
    genres = {
      find: jest.fn(),
      create: jest.fn((genre: Partial<Genre>) => genre as Genre),
      save: jest.fn(),
      findOne: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenresService,
        { provide: getRepositoryToken(Genre), useValue: genres },
      ],
    }).compile();

    service = module.get(GenresService);
  });

  it('returns genres sorted by name', async () => {
    const results = [{ genre_pk: 'genre-1', genre_name: 'Drama' }] as Genre[];
    genres.find.mockResolvedValue(results);

    await expect(service.findAll()).resolves.toBe(results);
    expect(genres.find).toHaveBeenCalledWith({
      order: { genre_name: 'ASC' },
    });
  });

  it('creates and saves a genre', async () => {
    const created = { genre_pk: 'genre-1', genre_name: 'Drama' } as Genre;
    genres.create.mockReturnValue(created);
    genres.save.mockResolvedValue(created);

    await expect(service.create({ name: 'Drama' })).resolves.toBe(created);
    expect(genres.create).toHaveBeenCalledWith(
      expect.objectContaining({ genre_name: 'Drama' }),
    );
    expect(genres.save).toHaveBeenCalledWith(created);
  });

  it('removes an existing genre and reports missing genres', async () => {
    const genre = { genre_pk: 'genre-1' } as Genre;
    genres.findOne.mockResolvedValue(genre);
    await expect(service.remove('genre-1')).resolves.toBeUndefined();
    expect(genres.remove).toHaveBeenCalledWith(genre);

    genres.findOne.mockResolvedValue(null);
    await expect(service.remove('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(genres.remove).toHaveBeenCalledTimes(1);
  });
});
