import { ArrayNotEmpty, IsArray, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RolesService } from './roles.service';

export class CreateRoleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(/^[a-z0-9_]+$/)
  key!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nameAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nameEn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsArray()
  @IsString({ each: true })
  permissionKeys!: string[];
}

export class UpdateRolePermissionsDto {
  @IsArray()
  @IsString({ each: true })
  permissionKeys!: string[];
}

export class AssignUserRolesDto {
  @IsUUID()
  userId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  roleKeys!: string[];
}

@ApiTags('RBAC Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @RequirePermissions('roles.manage')
  @Get()
  listRoles() {
    return this.rolesService.listRoles();
  }

  @RequirePermissions('roles.manage')
  @Get('permissions')
  listPermissions() {
    return this.rolesService.listPermissions();
  }

  @RequirePermissions('roles.manage')
  @Post()
  createRole(@CurrentUser('id') actorId: string, @Body() dto: CreateRoleDto) {
    return this.rolesService.createRole(actorId, dto);
  }

  @RequirePermissions('roles.manage')
  @Patch(':id/permissions')
  updatePermissions(
    @CurrentUser('id') actorId: string,
    @Param('id') roleId: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.rolesService.updateRolePermissions(actorId, roleId, dto.permissionKeys);
  }

  @RequirePermissions('roles.manage')
  @Post('assign')
  assignUserRoles(@CurrentUser('id') actorId: string, @Body() dto: AssignUserRolesDto) {
    return this.rolesService.assignUserRoles(actorId, dto.userId, dto.roleKeys);
  }
}
