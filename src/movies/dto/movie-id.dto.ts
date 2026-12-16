import { Matches } from 'class-validator';

export class MovieIdDto {
  @Matches(/^[0-9a-f]{32}$/i, {
    message: 'Movie ID must consist of 32 hexadecimal characters',
  })
  id!: string;
}
