import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { Repository } from 'typeorm';
import { PasswordService } from '../common/password/password.service';
import { User } from './entity/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let users: jest.Mocked<Pick<Repository<User>, 'findOne' | 'update' | 'delete'>>;
  let passwords: jest.Mocked<Pick<PasswordService, 'hashPassword'>>;

  beforeEach(async () => {
    users = {
      findOne: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    passwords = { hashPassword: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: PasswordService, useValue: passwords },
      ],
    }).compile();
    service = module.get(UsersService);
  });

  it('finds a user and reports a missing user', async () => {
    const user = { user_pk: 'user-1' } as User;
    users.findOne.mockResolvedValue(user);
    await expect(service.findByUserPk('user-1')).resolves.toBe(user);

    users.findOne.mockResolvedValue(null);
    await expect(service.findByUserPk('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates only fields provided by the caller', async () => {
    users.findOne.mockResolvedValue({ user_pk: 'user-1' } as User);
    await expect(
      service.updateUser('user-1', { name: 'New name' }),
    ).resolves.toEqual({ message: 'User updated successfully' });
    expect(users.update).toHaveBeenCalledWith(
      { user_pk: 'user-1' },
      { user_name: 'New name' },
    );
  });

  it('hashes a new password before storing it', async () => {
    users.findOne.mockResolvedValue({ user_pk: 'user-1' } as User);
    passwords.hashPassword.mockResolvedValue('hashed-password');
    await expect(
      service.updatePassword('user-1', 'new-password'),
    ).resolves.toEqual({ message: 'Password updated successfully' });
    expect(passwords.hashPassword).toHaveBeenCalledWith('new-password');
    expect(users.update).toHaveBeenCalledWith(
      { user_pk: 'user-1' },
      { user_password: 'hashed-password' },
    );
  });

  it('deletes an existing user after checking that it exists', async () => {
    users.findOne.mockResolvedValue({ user_pk: 'user-1' } as User);
    await expect(service.deleteUser('user-1')).resolves.toEqual({
      message: 'User deleted successfully',
    });
    expect(users.delete).toHaveBeenCalledWith({ user_pk: 'user-1' });
  });
});
