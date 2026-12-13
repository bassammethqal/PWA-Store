import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators';
import { ApplicationsService } from './applications.service';

@ApiTags('Storefront & Applications')
@Controller()
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Public()
  @Get('storefront/homepage')
  getHomepage() {
    return this.applicationsService.getHomepageData();
  }

  @Public()
  @Get('apps')
  listApps(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('minRating') minRating?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.applicationsService.searchApps({
      search,
      category,
      minRating: minRating ? Number(minRating) : undefined,
      sort,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 16,
    });
  }

  @Public()
  @Get('apps/suggest')
  suggest(@Query('q') q = '') {
    return this.applicationsService.suggest(q);
  }

  @Public()
  @Get('apps/:slug')
  getBySlug(@Param('slug') slug: string) {
    return this.applicationsService.getBySlug(slug);
  }

  @Public()
  @Get('apps/:slug/reviews')
  getReviews(@Param('slug') slug: string, @Query('page') page?: string, @Query('perPage') perPage?: string) {
    return this.applicationsService.getReviewsBySlug(
      slug,
      page ? Number(page) : 1,
      perPage ? Number(perPage) : 10,
    );
  }
}
