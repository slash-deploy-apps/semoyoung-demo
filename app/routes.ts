import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('login', 'routes/login.tsx'),
  route('signup', 'routes/signup.tsx'),
  route('generate', 'routes/generate.tsx'),
  route('library', 'routes/library.tsx'),
  route('sets/:id', 'routes/sets.$id.tsx'),
  route('sets/:id/pdf', 'routes/sets.$id.pdf.tsx'),
  route('api/auth/*', 'routes/api.auth.$.ts'),
  route('api/health', 'routes/api.health.ts'),
] satisfies RouteConfig;
