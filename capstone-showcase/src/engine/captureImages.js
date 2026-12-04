const decoded = new Map();

export async function preloadCaptureImages(urls) {
  await Promise.all([...new Set(urls)].map(async (url) => {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error(`Capture image failed to load: ${url}`);
    }
    decoded.set(url, image);
  }));
}

export function captureImage(url) {
  return decoded.get(url);
}
