import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, RequireVerifiedEmail } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.favoritesService.listForUser(userId);
  }

  @Get('ids')
  listIds(@CurrentUser('id') userId: string) {
    return this.favoritesService.listIdsForUser(userId);
  }

  @RequireVerifiedEmail()
  @RequirePermissions('favorites.manage')
  @Post(':applicationId')
  toggle(@CurrentUser('id') userId: string, @Param('applicationId') applicationId: string) {
    return this.favoritesService.toggle(userId, applicationId);
  }

  @RequireVerifiedEmail()
  @RequirePermissions('favorites.manage')
  @Delete(':applicationId')
  remove(@CurrentUser('id') userId: string, @Param('applicationId') applicationId: string) {
    return this.favoritesService.remove(userId, applicationId);
  }
}
