import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

// Point d'import unique de zod : messages en français et métadonnées OpenAPI.
extendZodWithOpenApi(z);
z.config(z.locales.fr());

export { z };
