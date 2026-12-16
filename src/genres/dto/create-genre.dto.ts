import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateGenre {
  @IsString()
  @IsNotEmpty({ message: 'Genre is required' })
  @MaxLength(100, { message: 'Genre must not exceed 100 characters' })
  name!: string;
}