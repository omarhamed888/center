import { ValueTransformer } from 'typeorm';

/** MySQL unsigned bigint values must never be coerced through JavaScript numbers. */
export const bigintStringTransformer: ValueTransformer = {
  to: (value: string | null | undefined) => value,
  from: (value: string | number | null) => (value === null ? null : String(value)),
};
