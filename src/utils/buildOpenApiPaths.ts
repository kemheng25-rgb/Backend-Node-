import j2s from 'joi-to-swagger';
import { getApiRegistry, ResponseDoc } from './apiRegistry';

interface OpenApiOperation {
  summary: string;
  tags: string[];
  security?: Array<Record<string, never[]>>;
  parameters?: unknown[];
  requestBody?: unknown;
  responses: Record<string, unknown>;
}

function buildParameters(schema: import('joi').ObjectSchema | undefined, location: 'path' | 'query') {
  if (!schema) return [];
  const { swagger } = j2s(schema);
  const required: string[] = swagger.required || [];
  return Object.entries(swagger.properties || {}).map(([name, propSchema]) => ({
    in: location,
    name,
    required: location === 'path' ? true : required.includes(name),
    schema: propSchema,
  }));
}

function buildResponses(responses: Record<number, ResponseDoc>) {
  const built: Record<string, unknown> = {};
  for (const [status, resp] of Object.entries(responses)) {
    built[status] = {
      description: resp.description,
      ...(resp.schemaRef && {
        content: {
          'application/json': { schema: { $ref: resp.schemaRef } },
        },
      }),
    };
  }
  return built;
}

// Builds the OpenAPI `paths` object entirely from route metadata recorded via
// defineRoute() — no file scanning, no hand-written per-route JSDoc. Adding a
// new route through defineRoute() makes it appear here automatically.
export function buildOpenApiPaths(): Record<string, Record<string, OpenApiOperation>> {
  const paths: Record<string, Record<string, OpenApiOperation>> = {};

  for (const route of getApiRegistry()) {
    const pathItem = (paths[route.fullPath] ??= {});

    const parameters = [...buildParameters(route.paramsSchema, 'path'), ...buildParameters(route.querySchema, 'query')];

    const operation: OpenApiOperation = {
      summary: route.summary,
      tags: route.tags,
      responses: buildResponses(route.responses),
    };

    if (parameters.length) operation.parameters = parameters;
    if (route.auth) operation.security = [{ bearerAuth: [] }];
    if (route.bodySchema) {
      const { swagger } = j2s(route.bodySchema);
      operation.requestBody = {
        required: true,
        content: { 'application/json': { schema: swagger } },
      };
    }

    pathItem[route.method] = operation;
  }

  return paths;
}
