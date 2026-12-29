import {
    Controller,
    Post,
    Body,
    HttpCode,
    HttpStatus,
    UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { SignUpDto } from './dto/signup.dto';
import { LogInDto } from './dto/login.dto';
import { Public } from './decorators/public.decorator';

@Controller('/auth')
export class AuthController {

    constructor(
        private readonly authService: AuthService
    ) {}

    //------------------ POST user signup ------------------//
    @Post('/signup')
    @Public()
    @HttpCode(HttpStatus.CREATED)
    signup(@Body() signUpDto: SignUpDto) {
        return this.authService.signup(signUpDto);
    }

    //------------------ POST user login ------------------//
    // login er post request, da vi sender data (email og password) til serveren for at logge ind.
    @Post('/login')
    @Public()
    @UseGuards(ThrottlerGuard)
    @HttpCode(HttpStatus.OK)
    login(@Body() logInDto: LogInDto) {
        return this.authService.login(logInDto);
    }
}