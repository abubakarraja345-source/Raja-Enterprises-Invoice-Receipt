export const imageSource = (v) =>
  v === null ||
  (typeof v === 'string' &&
    v.length <= 2796204 &&
    /^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|webp;base64,UklGR)[A-Za-z0-9+/]+=*$/.test(
      v,
    ));
export async function safeImage(src) {
  if (!src || !imageSource(src)) throw Error('Choose a PNG, JPEG or WebP under 2 MB.');
  const img = new Image();
  img.src = src;
  let timer;
  try {
    await Promise.race([
      img.decode(),
      new Promise((_, reject) => {
        timer = setTimeout(reject, 8000);
      }),
    ]);
  } catch {
    throw Error('Cannot decode image.');
  } finally {
    clearTimeout(timer);
  }
  if (!img.width || !img.height || Math.max(img.width, img.height) > 4096)
    throw Error('Maximum image dimensions are 4096 × 4096.');
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const data = c.toDataURL();
  if (!imageSource(data)) throw Error('Please choose a smaller image.');
  return data;
}
