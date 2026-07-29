import { Router, RequestHandler } from 'express';
import { ObjectSchema } from 'joi';
import { validateRequest } from '../middlewares/validateRequest';
import { authenticate } from '../middlewares/auth';

export interface ResponseDoc {
  description: string;
  // Ref to a fully-formed response schema already in components.schemas
  // (already includes any {data}/{data,meta} envelope) — see src/index.ts.
  schemaRef?: string;
}

export interface RouteDefinition {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string; // Express-style, e.g. '/:id'
  fullPath: string; // OpenAPI-style, e.g. '/api/v1/users/{id}'
  summary: string;
  tags: string[];
  auth?: boolean;
  extraMiddleware?: RequestHandler[]; // applied before schema-driven validation (e.g. rate limiters)
  bodySchema?: ObjectSchema;
  paramsSchema?: ObjectSchema;
  querySchema?: ObjectSchema;
  responses: Record<number, ResponseDoc>;
  handler: RequestHandler;
}

const registry: RouteDefinition[] = [];

export function getApiRegistry(): RouteDefinition[] {
  return registry;
}

// Registers the real Express route AND records its OpenAPI documentation from
// the same Joi schemas used for validation, so the two can never drift apart —
// there is no separate hand-written doc to forget updating.
export function defineRoute(router: Router, def: RouteDefinition): void {
  registry.push(def);

  const middlewares: RequestHandler[] = [...(def.extraMiddleware || [])];
  if (def.auth) middlewares.push(authenticate);
  if (def.paramsSchema) middlewares.push(validateRequest(def.paramsSchema, 'params'));
  if (def.querySchema) middlewares.push(validateRequest(def.querySchema, 'query'));
  if (def.bodySchema) middlewares.push(validateRequest(def.bodySchema));

  router[def.method](def.path, ...middlewares, def.handler);
}
