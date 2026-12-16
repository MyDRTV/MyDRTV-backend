import { IsString, IsOptional, MaxLength, IsInt } from 'class-validator';

export class UpdateMovieDto {
  @IsString()
  @IsOptional()
  @MaxLength(255, { message: 'Title must be at most 255 characters' })
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  genre?: string;

  @IsInt()
  @IsOptional()
  release_year?: number;

  @IsString()
  @IsOptional()
  poster_url?: string;
}
