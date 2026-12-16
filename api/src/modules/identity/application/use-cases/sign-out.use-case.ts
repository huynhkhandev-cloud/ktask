import { Injectable } from '@nestjs/common';
import { SignInService } from '@nestjs/authentication';

@Injectable()
export class SignOutUseCase {
  constructor(private readonly signInService: SignInService) {}

  async execute(): Promise<void> {
    await this.signInService.signOut();
  }
}
