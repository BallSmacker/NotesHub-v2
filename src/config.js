// Where the API lives. In development Vite forwards /api to the backend (see vite.config.js), so nothing needs
// setting. Set VITE_API_BASE_URL only when the frontend and the API are served from different origins.
export const config = {
  apiBaseUrl: import.meta.env?.VITE_API_BASE_URL || '/api/v1',
};
