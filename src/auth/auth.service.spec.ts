import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { PasswordService } from '../common/password/password.service';
import { User } from '../users/entity/user.entity';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let users: jest.Mocked<
    Pick<Repository<User>, 'findOne' | 'save' | 'createQueryBuilder'>
  > & {
    create: jest.Mock<User, [Partial<User>]>;
  };
  let passwords: jest.Mocked<Pick<PasswordService, 'hashPassword' | 'comparePassword'>>;
  let jwt: jest.Mocked<Pick<JwtService, 'signAsync'>>;

  beforeEach(async () => {
    users = {
      findOne: jest.fn(),
      create: jest.fn((user: Partial<User>) => user as User),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    passwords = {
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
    };
    jwt = { signAsync: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: PasswordService, useValue: passwords },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  it('creates a user after checking uniqueness and hashing the password', async () => {
    users.findOne.mockResolvedValue(null);
    passwords.hashPassword.mockResolvedValue('hashed-password');
    users.save.mockResolvedValue({} as User);

    await expect(
      service.signup({
        email: 'person@example.com',
        username: 'person',
        password: 'secret',
      }),
    ).resolves.toEqual({ message: 'User created' });

    expect(users.findOne).toHaveBeenNthCalledWith(1, {
      where: { user_email: 'person@example.com' },
    });
    expect(users.findOne).toHaveBeenNthCalledWith(2, {
      where: { user_name: 'person' },
    });
    expect(passwords.hashPassword).toHaveBeenCalledWith('secret');
    expect(users.save).toHaveBeenCalledWith(
      expect.objectContaining({
        user_name: 'person',
        user_email: 'person@example.com',
        user_role: 'user',
        user_password: 'hashed-password',
      }),
    );
  });

  it('rejects duplicate email without hashing or saving', async () => {
    users.findOne.mockResolvedValue({ user_pk: 'existing' } as User);

    await expect(
      service.signup({
        email: 'person@example.com',
        username: 'person',
        password: 'secret',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(passwords.hashPassword).not.toHaveBeenCalled();
    expect(users.save).not.toHaveBeenCalled();
  });

  it('rejects duplicate username', async () => {
    users.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ user_pk: 'existing' } as User);

    await expect(
      service.signup({
        email: 'person@example.com',
        username: 'person',
        password: 'secret',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(passwords.hashPassword).not.toHaveBeenCalled();
  });

  it('returns a signed token on successful login', async () => {
    const user = {
      user_pk: 'user-1',
      user_role: 'user',
      user_password: 'hashed-password',
    } as User;
    const query = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(user),
    };
    users.createQueryBuilder.mockReturnValue(query as never);
    passwords.comparePassword.mockResolvedValue(true);
    jwt.signAsync.mockResolvedValue('token');

    await expect(
      service.login({ email: 'person@example.com', password: 'secret' }),
    ).resolves.toEqual({
      message: 'Login successful',
      access_token: 'token',
      user_pk: 'user-1',
      user_role: 'user',
    });
    expect(query.where).toHaveBeenCalledWith('user.user_email = :email', {
      email: 'person@example.com',
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'user-1' });
  });

  it('rejects a missing user or an invalid password', async () => {
    const query = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    users.createQueryBuilder.mockReturnValue(query as never);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'secret' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    query.getOne.mockResolvedValue({ user_password: 'hash' } as User);
    passwords.comparePassword.mockResolvedValue(false);
    await expect(
      service.login({ email: 'person@example.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
});
