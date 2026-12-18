const MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
};

export const mimeFor = (name) => {
  const match = /\.([a-z0-9]+)$/i.exec(String(name ?? ''));
  return MIME[match ? match[1].toLowerCase() : ''] ?? 'application/octet-stream';
};
