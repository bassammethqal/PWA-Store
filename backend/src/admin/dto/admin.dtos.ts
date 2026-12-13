import { ApplicationStatus, BannerPlacement, NotificationType, ReportStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import {
  IsSafePublicUrl,
  isValidSafePublicHttpsUrl,
} from '../../common/validators/safe-public-url.validator';

export function isSafeAssetOrPublicUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 500) {
    return false;
  }
  if (/^\/[a-zA-Z0-9._/-]+$/.test(value) && !value.includes('..') && !value.startsWith('//')) {
    return true;
  }
  return isValidSafePublicHttpsUrl(value);
}

export function IsSafeAssetOrPublicUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeAssetOrPublicUrl',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid public https:// URL or relative /asset path`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown) {
          return isSafeAssetOrPublicUrl(value);
        },
      },
    });
  };
}

export class AdminAppImageInputDto {
  @IsSafeAssetOrPublicUrl()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}

export class AdminCreateAppDto {
  @IsOptional()
  @IsUUID()
  developerId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nameAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nameEn!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  publisherName!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  categoryIds!: string[];

  @IsString()
  @MinLength(10)
  @MaxLength(300)
  shortDescriptionAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  shortDescriptionEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionEn?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  features?: string[];

  @IsSafePublicUrl()
  appUrl!: string;

  @IsSafePublicUrl()
  manifestUrl!: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  iconUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => AdminAppImageInputDto)
  screenshots?: AdminAppImageInputDto[];

  @IsOptional()
  @IsString()
  @Matches(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/)
  version?: string;

  @IsOptional()
  @IsSafePublicUrl()
  privacyPolicyUrl?: string;

  @IsOptional()
  @IsBoolean()
  supportsOffline?: boolean;

  @IsOptional()
  @IsBoolean()
  isPwaInstallable?: boolean;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsBoolean()
  isSponsored?: boolean;
}

export class AdminUpdateAppDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nameAr?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  nameEn?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  publisherName?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(300)
  shortDescriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  shortDescriptionEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descriptionEn?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsSafePublicUrl()
  appUrl?: string;

  @IsOptional()
  @IsSafePublicUrl()
  manifestUrl?: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  iconUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => AdminAppImageInputDto)
  screenshots?: AdminAppImageInputDto[];

  @IsOptional()
  @IsSafePublicUrl()
  privacyPolicyUrl?: string;

  @IsOptional()
  @IsBoolean()
  supportsOffline?: boolean;

  @IsOptional()
  @IsBoolean()
  isPwaInstallable?: boolean;

  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsBoolean()
  isSponsored?: boolean;
}

export class TogglePublishDto {
  @IsBoolean()
  isPublished!: boolean;
}

export class ToggleFeatureDto {
  @IsBoolean()
  isFeatured!: boolean;
}

export class CreateCategoryDto {
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameEn!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  @MaxLength(140)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionEn?: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  icon3dUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameAr?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameEn?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  @MaxLength(140)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionEn?: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  icon3dUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CategoryOrderItemDto {
  @IsUUID()
  id!: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder!: number;
}

export class ReorderCategoriesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CategoryOrderItemDto)
  items!: CategoryOrderItemDto[];
}

export class UpdateDeveloperProfileStatusDto {
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @IsOptional()
  @IsBoolean()
  isSuspended?: boolean;
}

export class UpdateReviewVisibilityDto {
  @IsBoolean()
  isHidden!: boolean;
}

export class ResolveReportDto {
  @IsEnum(ReportStatus)
  status!: ReportStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolutionNote?: string;

  @IsOptional()
  @IsEnum(['NONE', 'HIDE', 'DELETE'])
  actionOnReview?: 'NONE' | 'HIDE' | 'DELETE';
}

export class BroadcastNotificationDto {
  @IsEnum(['ALL', 'ROLE', 'USER'])
  targetType!: 'ALL' | 'ROLE' | 'USER';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  targetRoleKey?: string;

  @IsOptional()
  @IsUUID()
  targetUserId?: string;

  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  titleAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  titleEn?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  bodyAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bodyEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  actionUrl?: string;
}

export class NotificationTemplateItemDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  key!: string;

  @IsString()
  @MaxLength(120)
  nameAr!: string;

  @IsString()
  @MaxLength(120)
  nameEn!: string;

  @IsString()
  @MaxLength(180)
  titleAr!: string;

  @IsString()
  @MaxLength(180)
  titleEn!: string;

  @IsString()
  @MaxLength(2000)
  bodyAr!: string;

  @IsString()
  @MaxLength(2000)
  bodyEn!: string;
}

export class SaveNotificationTemplatesDto {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => NotificationTemplateItemDto)
  templates!: NotificationTemplateItemDto[];
}

export class CreateBannerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  titleAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  titleEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subtitleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subtitleEn?: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  imageUrl?: string;

  @IsOptional()
  @IsUUID()
  targetApplicationId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetUrl?: string;

  @IsOptional()
  @IsEnum(BannerPlacement)
  placement?: BannerPlacement;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateBannerDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  titleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  titleEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subtitleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subtitleEn?: string;

  @IsOptional()
  @IsSafeAssetOrPublicUrl()
  imageUrl?: string;

  @IsOptional()
  @IsUUID()
  targetApplicationId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetUrl?: string;

  @IsOptional()
  @IsEnum(BannerPlacement)
  placement?: BannerPlacement;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateHomepageSectionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  titleAr?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  titleEn?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class SetHomepageSectionAppsDto {
  @IsArray()
  @ArrayMaxSize(24)
  @IsUUID('4', { each: true })
  applicationIds!: string[];
}

export class UpdateStoreSettingsDto {
  @IsObject()
  settings!: Record<string, unknown>;
}
