import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsSafePublicUrl } from '../../common/validators/safe-public-url.validator';

export class CreateDeveloperRequestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  displayName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  studioName?: string;

  @IsEmail()
  @MaxLength(255)
  contactEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsSafePublicUrl()
  websiteUrl?: string;

  @IsOptional()
  @IsObject()
  socialLinks?: Record<string, string>;

  @IsString()
  @MinLength(15)
  @MaxLength(2000)
  bio!: string;
}

export class RejectReasonDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1500)
  reason!: string;
}

export class ValidateManifestDto {
  @IsSafePublicUrl()
  manifestUrl!: string;
}

export class ScreenshotInputDto {
  @IsSafePublicUrl()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}

export class CreateApplicationDto {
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
  @IsSafePublicUrl()
  iconUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ScreenshotInputDto)
  screenshots?: ScreenshotInputDto[];

  @IsString()
  @Matches(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, { message: 'Version must follow semantic format e.g. 1.0.0' })
  version!: string;

  @IsOptional()
  @IsDateString()
  releaseDate?: string;

  @IsOptional()
  @IsSafePublicUrl()
  privacyPolicyUrl?: string;

  @IsOptional()
  @IsBoolean()
  supportsOffline?: boolean;
}

export class UpdateApplicationDto {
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
  @IsSafePublicUrl()
  iconUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ScreenshotInputDto)
  screenshots?: ScreenshotInputDto[];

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
}

export class SubmitUpdateDto {
  @IsString()
  @Matches(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, { message: 'Version must follow semantic format e.g. 1.1.0' })
  versionNumber!: string;

  @IsSafePublicUrl()
  appUrl!: string;

  @IsOptional()
  @IsSafePublicUrl()
  manifestUrl?: string;

  @IsOptional()
  @IsDateString()
  releaseDate?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(3000)
  changelogAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  changelogEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  fixesImprovements?: string;
}

export class ReplyReviewDto {
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  reply!: string;
}
