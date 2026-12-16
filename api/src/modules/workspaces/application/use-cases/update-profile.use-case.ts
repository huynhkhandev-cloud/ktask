import { extname } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserResponse, UpdateProfileInput } from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import {
  AppError,
  UnauthorizedError,
} from '../../../../core/errors/app-error';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import { GetCurrentUserUseCase } from './get-current-user.use-case';

const ALLOWED_AVATAR_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    private readonly identity: IdentityFacade,
    private readonly getCurrentUser: GetCurrentUserUseCase,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async updateDisplayName(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<CurrentUserResponse> {
    const updated = await this.identity.updateProfile(userId, {
      displayName: input.displayName,
    });
    if (!updated) throw new UnauthorizedError();
    return this.getCurrentUser.execute(userId);
  }

  async uploadAvatar(
    userId: string,
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number } | undefined,
  ): Promise<CurrentUserResponse> {
    if (!file) throw new AppError('Avatar image file is required.', 400);
    if (!ALLOWED_AVATAR_TYPES.has(file.mimetype)) {
      throw new AppError(
        'Only JPEG, PNG, WebP, or GIF image files are allowed.',
        400,
      );
    }
    if (file.size > MAX_AVATAR_BYTES) {
      throw new AppError('File size must be under 5 MB.', 400);
    }

    const user = await this.identity.findUserById(userId);
    if (!user) throw new UnauthorizedError();

    const ext =
      EXT_BY_MIME[file.mimetype] ??
      (extname(file.originalname).toLowerCase() || '.jpg');
    const key = `avatars/${userId}/${uuidv7()}${ext}`;
    const stored = await this.storage.put({
      key,
      body: file.buffer,
      contentType: file.mimetype,
    });

    const previousAvatar = user.avatarUrl;
    await this.identity.updateProfile(userId, { avatarUrl: stored.key });

    if (previousAvatar && previousAvatar.startsWith('avatars/')) {
      await this.storage.delete(previousAvatar).catch(() => undefined);
    }

    return this.getCurrentUser.execute(userId);
  }
}
