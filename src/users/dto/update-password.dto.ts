import { IsString, Length } from 'class-validator';

export class UpdatePasswordDto {
  @IsString()
  @Length(8, 255, { message: 'Password must be between 8 and 255 characters' })
  newPassword!: string;
}
