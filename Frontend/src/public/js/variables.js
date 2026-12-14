const BACKEND_BASE_URL =
  typeof window !== 'undefined' && window.BACKEND_URL
    ? window.BACKEND_URL
    : 'http://localhost:8080';
const URL_API_SERVER_V1 = `${BACKEND_BASE_URL}/api/v1`;
const URL_API_SERVER_V2 = `http://localhost:3012/api/v1`;
