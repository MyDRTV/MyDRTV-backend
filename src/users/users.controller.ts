import { Controller, Get, Patch, Delete, UseGuards, HttpCode, HttpStatus, Param, Body, Req, ForbiddenException,} from '@nestjs/common';
import { UsersService } from './users.service';
import { Roles } from '../auth/decorators/role.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UpdateUser } from './dto/update-user.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';

@Controller('/users')
@UseGuards(RolesGuard)
export class UsersController {
  constructor(private readonly UsersService: UsersService) {}

  // Kun ejeren selv eller en admin må ændre eller slette en bruger
  private async assertOwnerOrAdmin(userPk: string, targetId: string) {
    if (userPk === targetId) return;

    const currentUser = await this.UsersService.findByUserPk(userPk);
    if (currentUser.user_role !== 'admin') {
      throw new ForbiddenException('You do not have access to this user');
    }
  }

  //------------------ GET user by id ------------------//
  @Get(':id')
  @Roles('admin', 'user')
  @HttpCode(HttpStatus.OK)
  findOne(@Param('id') id: string) {
    return this.UsersService.findByUserPk(id);
  }

  //------------------  UPDATE user by id ------------------//
  @Patch(':id')
  @Roles('admin', 'user')
  @HttpCode(HttpStatus.OK)
  async updateUser(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUser,
    @Req() request: { user?: { sub?: string } },
  ) {
    // Kontrollér at brugeren er logget ind og har adgang til at opdatere denne profil
    const userPk = request.user?.sub;

    if (!userPk) {
      throw new ForbiddenException('User not identified');
    }

    await this.assertOwnerOrAdmin(userPk, id);

    return this.UsersService.updateUser(id, updateUserDto);
  }

  //------------------  UPDATE user password by id ------------------//
  @Patch(':id/password')
  @Roles('admin', 'user')
  @HttpCode(HttpStatus.OK)
  updatePassword(
    @Param('id') id: string,
    @Body() dto: UpdatePasswordDto,
    @Req() request: { user?: { sub?: string } },
  ) {
    if (request.user?.sub !== id) {
      throw new ForbiddenException('You can only change your own password');
    }

    return this.UsersService.updatePassword(id, dto.newPassword);
  }

  //------------------  DELETE user by id ------------------//
  @Delete(':id')
  @Roles('admin', 'user')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(
    @Param('id') id: string,
    @Req() request: { user?: { sub?: string } },
  ) {
    const userPk = request.user?.sub;

    if (!userPk) {
      throw new ForbiddenException('User not identified');
    }

    await this.assertOwnerOrAdmin(userPk, id);

    await this.UsersService.deleteUser(id);
  }
}
