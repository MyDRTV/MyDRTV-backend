import { IsNotEmpty, IsString, MaxLength, IsInt } from 'class-validator';

export class CreateMovieDto {
  @IsString()
  @MaxLength(255, { message: 'Title must be at most 255 characters' })
  @IsNotEmpty({ message: 'Movie must have a title' })
  title: string;

  @IsString()
  description: string;

  @IsString()
  @IsNotEmpty({ message: 'Movie must have a genre' })
  genre: string;

  @IsInt()
  @IsNotEmpty({ message: 'Movie must have a release year' })
  release_year: number;

  @IsString()
  poster_url: string;
}
