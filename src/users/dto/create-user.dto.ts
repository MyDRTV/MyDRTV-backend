import {IsNotEmpty, IsString, IsDateString, IsBoolean, Max, Min, IsEmail} from 'class-validator';

export class CreateUser {
  @IsString()
  @IsNotEmpty({ message: 'User must have an ID' })
  @Min(32)
  @Max(32)
  id: string;

  @IsString()
  @Max(50, { message: 'Name must be at most 50 characters' })
  @IsNotEmpty({ message: 'Name is required' })
  name: string;

  @IsString({ message: 'Must be a valid email address' })
  @IsEmail()
  @IsNotEmpty({ message: 'Email is required' })
  @Max(255)
  email: string;

  @IsString()
  @Min(8,  {message: 'Password must be at least 8 characters' })
  @Max(255)
  @IsNotEmpty({ message: 'Password is required' })
  password: string;

  @IsBoolean()
  @IsNotEmpty({ message: 'User must have a role' })
  role: boolean;

  @IsDateString()
  @IsNotEmpty({ message: 'User must have a creation time' })
  created_at: number;
}
