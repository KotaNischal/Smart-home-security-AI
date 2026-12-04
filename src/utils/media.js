// Helpers for fetching, rendering, and downloading authenticated media endpoints

const PROTECTED_MEDIA_PREFIXES = [
  '/api/media/evidence/',
  '/api/media/uploads/',
  '/api/media/gallery-file',
];

export function needsAuthMedia(url) {
  if (typeof url !== 'string') return false;
  return PROTECTED_MEDIA_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export async function fetchAuthMediaBlob(url, signal) {
  const token = localStorage.getItem('homeguard_token');
  const headers = token && needsAuthMedia(url) ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(url, { headers, signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch media (${response.status})`);
  }
  return response.blob();
}

export async function downloadAuthMedia(url, filename) {
  if (!url) return;
  if (!needsAuthMedia(url)) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const blob = await fetchAuthMediaBlob(url);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function loadAuthImageElement(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';

  if (!needsAuthMedia(url)) {
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
      img.src = url;
    });
    return img;
  }

  const blob = await fetchAuthMediaBlob(url);
  const objectUrl = URL.createObjectURL(blob);
  try {
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
      img.src = objectUrl;
    });
    return img;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
