import axios from 'axios';

// ---------------------------------------------------------------------------
// Resolve the API base URL exactly once at module load.
//
// Rules:
//   1. Use VITE_API_URL when set (must be the full backend URL including /api,
//      e.g. https://<backend>.onrender.com/api).
//   2. Strip any accidental trailing slash so paths like /auth/google don't
//      produce double-slash URLs.
//   3. If the env var already ends with "/api" keep it as-is; if it ends with
//      "/api/" normalise it.  Never append a second "/api".
//   4. Fall back to the Vite dev-proxy path "/api" ONLY in development
//      (NODE_ENV=development or when running via vite dev server).  On a
//      deployed Vercel build the fallback would hit the Vercel origin, so we
//      explicitly warn and still use "/api" so network errors surface clearly
//      rather than silently returning Vercel 404s.
// ---------------------------------------------------------------------------
const rawApiUrl = import.meta.env.VITE_API_URL ?? '';

// Normalise: remove trailing slash, then remove a duplicate trailing "/api"
// that would otherwise produce "/api/api/…" when axios appends a path.
const normalised = rawApiUrl
  .replace(/\/+$/, '')           // strip trailing slashes
  .replace(/\/api\/api$/, '/api'); // collapse accidental double /api

const BASE_URL = normalised || '/api';

if (!rawApiUrl && import.meta.env.PROD) {
  // Surface misconfiguration loudly in the browser console on production builds
  console.error(
    '[api] VITE_API_URL is not set. API calls will target the Vercel origin ' +
    'and will fail. Set VITE_API_URL=https://<your-render-backend>.onrender.com/api ' +
    'in your Vercel environment variables.'
  );
}

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('js_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
