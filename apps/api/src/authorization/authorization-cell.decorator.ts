import { SetMetadata } from '@nestjs/common';

export const AUTHORIZATION_CELL_KEY = 'authorizationCell';

export type AuthorizationCellRequirement = {
  readonly resourceKey: string;
  readonly actionKey: string;
};

export const AuthorizationCell = (resourceKey: string, actionKey: string) =>
  SetMetadata(AUTHORIZATION_CELL_KEY, { resourceKey, actionKey } satisfies AuthorizationCellRequirement);
