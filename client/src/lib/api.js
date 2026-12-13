let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('ከአገልጋዩ ጋር መገናኘት አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/login') onUnauthorized();
  if (!res.ok) {
    const err = new Error(data.error || `ስህተት (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};
