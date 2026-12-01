import { repo } from './repo';
/** Photo upload helpers shared by the trek and place editors. */
/** upload limits: original file and the stored (resized) photo */
export const MAX_UPLOAD_MB = 15;
export const MAX_STORED_KB = 400;
export const MAX_SIDE = 1600;

/** Show a stored photo in the admin: bundled photos live in /trek/, uploads are Storage URLs (older ones data: URLs). */
export const photoUrl = (src: string) => (src.startsWith('asset:') ? `${import.meta.env.BASE_URL}trek/${src.slice(6)}.webp` : src);
export const kb = (dataUrl: string) => Math.round((dataUrl.length * 3) / 4 / 1024);
/** short note under a photo in the editor */
export const photoNote = (src: string) => (src.startsWith('asset:') ? '앱 내장 사진' : src.startsWith('data:') ? `${kb(src)}KB · DB 안에 저장됨 (옮기기 필요)` : '☁️ 사진 저장소');

/** srcs that were in `before` but are gone in `after` (to delete from Storage) */
export const dropped = (before: { src: string }[] | undefined, after: { src: string }[] | undefined) => {
  const keep = new Set((after ?? []).map((p) => p.src));
  return (before ?? []).map((p) => p.src).filter((s) => !keep.has(s));
};

/** Upload every photo still stored as a data: URL; returns the new list and how many moved. */
export async function moveToStorage<P extends { src: string }>(photos: P[] | undefined, folder: 'spots' | 'treks', ownerId: string): Promise<{ photos: P[]; moved: number }> {
  let moved = 0;
  const out: P[] = [];
  for (const p of photos ?? []) {
    if (p.src.startsWith('data:')) {
      out.push({ ...p, src: await repo.uploadPhoto(p.src, folder, ownerId) });
      moved++;
    } else out.push(p);
  }
  return { photos: out, moved };
}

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

