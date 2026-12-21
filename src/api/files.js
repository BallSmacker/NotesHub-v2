import { http, safeId } from './http.js';

// PDFs need the bearer token, and an <iframe> or a plain link cannot send it. So the PDF is fetched as a blob and
// shown from a temporary local URL. Callers must release it with URL.revokeObjectURL() when they are done.
export async function fetchResourcePdfUrl(resourceId) {
  const response = await http.get(`/resources/${safeId(resourceId)}/file`, { responseType: 'blob' });
  return URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
}

// Downloads through the server's /download route, which also records the download.
export async function downloadResourcePdf(resourceId, { onDownloadProgress } = {}) {
  const response = await http.get(`/resources/${safeId(resourceId)}/download`, {
    responseType: 'blob',
    onDownloadProgress,
  });
  const filename = filenameFrom(response.headers['content-disposition']) || 'resource.pdf';
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function filenameFrom(header) {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) return decodeURIComponent(encoded[1]);
  const plain = /filename="([^"]+)"/i.exec(header);
  return plain ? plain[1] : null;
}
