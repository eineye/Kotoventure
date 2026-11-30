/** Photo upload helpers shared by the trek and place editors. */
/** upload limits: original file and the stored (resized) photo */
export const MAX_UPLOAD_MB = 15;
export const MAX_STORED_KB = 250;
export const MAX_SIDE = 1280;

/** Show a stored photo in the admin: bundled photos live in /trek/, uploads are data: URLs. */
export const photoUrl = (src: string) => (src.startsWith('asset:') ? `${import.meta.env.BASE_URL}trek/${src.slice(6)}.webp` : src);
export const kb = (dataUrl: string) => Math.round((dataUrl.length * 3) / 4 / 1024);

/** Resize in the browser and re-encode as JPEG until it fits MAX_STORED_KB. */
export async function compress(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 올릴 수 있어요.');
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`파일이 너무 커요 (최대 ${MAX_UPLOAD_MB}MB).`);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('이미지를 읽을 수 없어요.'));
    i.src = URL.createObjectURL(file);
  });
  let side = MAX_SIDE;
  for (let attempt = 0; attempt < 8; attempt++) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.72, 0.62, 0.52]) {
      const url = c.toDataURL('image/jpeg', q);
      if (kb(url) <= MAX_STORED_KB) return url;
    }
    side = Math.round(side * 0.8);
  }
  throw new Error(`사진을 ${MAX_STORED_KB}KB 이하로 줄이지 못했어요. 더 작은 사진을 써 주세요.`);
}

