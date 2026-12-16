import {IsNotEmpty, IsString, MaxLength, MinLength, IsEmail, IsOptional} from 'class-validator';

export class UpdateUser {

    @IsOptional()
    @IsString()
    @MaxLength(50, {message: 'Name must be at most 50 characters'})
    @IsNotEmpty({message: 'Name is required'})
    name?: string;

    @IsOptional()
    @IsEmail({}, {message: 'Must be a valid email address'})
    @MaxLength(255)
    @IsNotEmpty({ message: 'Email is required'})
    email?: string;

    @IsOptional()
    @IsString()
    @MinLength(8, {message: 'Password must be at least 8 characters'})
    @MaxLength(255)
    @IsNotEmpty({message: 'Password is required'})
    password?: string;
}