import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  NEST_API_PORT: Joi.number().port().default(3001),
  NEST_DB_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_DB_HOST: Joi.string().hostname().default('127.0.0.1'),
  NEST_DB_PORT: Joi.number().port().default(3306),
  NEST_DB_DATABASE: Joi.string().max(128).default('courses_nestjs_dev'),
  NEST_DB_USERNAME: Joi.string().max(128).default('courses_nestjs'),
  NEST_DB_PASSWORD: Joi.string().allow('').default(''),
  NEST_DB_SSL: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_CORS_ORIGINS: Joi.string().default('http://localhost:8000,http://localhost:5173'),
}).unknown();
