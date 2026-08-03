import { Equals } from 'class-validator';

export class AuthorizationCheckDto {
  @Equals('reports.track-financials')
  resourceKey!: 'reports.track-financials';

  @Equals('view')
  actionKey!: 'view';
}
