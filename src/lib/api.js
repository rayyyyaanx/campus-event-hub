const MAX_EDGE = 1600;
const MAX_BYTES = 480 * 1024;

/** Shrink a photo in the browser so uploads stay small and quick on a phone connection. */
async function shrinkImage(file) {
  if (!file || !file.type?.startsWith('image/') || file.size <= MAX_BYTES || typeof createImageBitmap !== 'function') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

async function shrinkForm(form) {
  const entries = Array.from(form.entries());
  if (!entries.some(([, value]) => value instanceof File && value.size > MAX_BYTES)) return form;
  const next = new FormData();
  for (const [key, value] of entries) {
    next.append(key, value instanceof File ? await shrinkImage(value) : value);
  }
  return next;
}

const request = async (path, { method = 'GET', body, isForm = false } = {}) => {
  const options = { method, credentials: 'same-origin', headers: {} };
  if (body && !isForm) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  } else if (body) {
    options.body = body;
  }
  const response = await fetch(`/api${path}`, options);
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
};

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: async (path, formData) => {
    const form = formData instanceof FormData ? await shrinkForm(formData) : formData;
    return request(path, { method: 'POST', body: form, isForm: true });
  },
};
