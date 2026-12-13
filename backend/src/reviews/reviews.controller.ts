import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Body, Controller, Delete, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, RequireVerifiedEmail } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ReviewsService } from './reviews.service';

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  comment?: string;
}

export class UpdateReviewDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  comment?: string;
}

export class ReportReviewDto {
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;
}

@ApiTags('Reviews')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @RequireVerifiedEmail()
  @RequirePermissions('reviews.create')
  @Post('apps/:slug/reviews')
  create(@CurrentUser('id') userId: string, @Param('slug') slug: string, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(userId, slug, dto);
  }

  @RequireVerifiedEmail()
  @RequirePermissions('reviews.update_own')
  @Patch('reviews/:id')
  update(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() dto: UpdateReviewDto) {
    return this.reviewsService.update(userId, id, dto);
  }

  @RequireVerifiedEmail()
  @RequirePermissions('reviews.delete_own')
  @Delete('reviews/:id')
  remove(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.reviewsService.remove(userId, id);
  }

  @RequireVerifiedEmail()
  @RequirePermissions('reports.create')
  @Post('reviews/:id/report')
  report(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() dto: ReportReviewDto) {
    return this.reviewsService.report(userId, id, dto);
  }
}
