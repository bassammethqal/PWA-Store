import { IsBoolean } from 'class-validator';
import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UsersService } from './users.service';

export class ToggleUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

@ApiTags('Users Admin')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @RequirePermissions('users.manage')
  @Get()
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.usersService.listUsers({
      search,
      role,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 20,
    });
  }

  @RequirePermissions('users.manage')
  @Get(':id')
  getUser(@Param('id') userId: string) {
    return this.usersService.getUserDetails(userId);
  }

  @RequirePermissions('users.manage')
  @Patch(':id/status')
  setStatus(@CurrentUser('id') actorId: string, @Param('id') userId: string, @Body() dto: ToggleUserStatusDto) {
    return this.usersService.setUserActiveStatus(actorId, userId, dto.isActive);
  }
}
