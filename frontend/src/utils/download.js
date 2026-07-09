import api from '../api/axios.js';

/**
 * GET a binary endpoint and trigger a browser download.
 * Uses the authenticated axios instance so the Bearer token is attached.
 */
export async function downloadFile(url, filename, params = {}) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
