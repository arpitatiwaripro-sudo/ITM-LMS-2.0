import axios from 'axios';

let baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

baseURL = baseURL.replace(/\/+$/, '');

if (baseURL !== '/api' && !baseURL.endsWith('/api')) {
  baseURL += '/api';
}

const api = axios.create({
  baseURL,
  timeout: 20000
});

api.interceptors.request.use((c) => {
  const t = localStorage.getItem('itm_token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (
      e.response?.status === 401 &&
      localStorage.getItem('itm_token') &&
      !e.config?.url?.includes('/auth/login')
    ) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(e);
  }
);

export const errMsg = (e) =>
  e.response?.data?.message ||
  (e.code === 'ERR_NETWORK'
    ? 'Cannot reach the server. Is it running?'
    : e.message);

export async function downloadFile(url, fallbackName = 'download') {
  const r = await api.get(url, { responseType: 'blob' });
  const cd = r.headers['content-disposition'] || '';
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd)?.[1];

  const a = document.createElement('a');
  a.href = URL.createObjectURL(r.data);
  a.download = name ? decodeURIComponent(name) : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default api;