"use client";

import { uploadMedia } from "../media/actions";

const MAX_EDGE = 2560;
const TARGET_BYTES = 3.5 * 1024 * 1024;

async function loadBitmap(file: Blob) {
  return await createImageBitmap(file);
}

/**
 * Shrinks big photos in the browser before upload, so camera files of any
 * size fit under the host's ~4.5 MB request limit. GIF/SVG/PDF pass through.
 */
export async function prepareFile(file: File): Promise<{ file: File; width?: number; height?: number }> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return { file };
  const bmp = await loadBitmap(file);
  let { width, height } = bmp;
  if (file.size <= TARGET_BYTES && Math.max(width, height) <= MAX_EDGE) return { file, width, height };
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  const type = file.type === "image/png" && file.size < 8 * 1024 * 1024 ? "image/png" : "image/jpeg";
  let quality = 0.88;
  let blob: Blob | null = null;
  for (let i = 0; i < 5; i++) {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type === "image/png" ? "image/jpeg" : type, quality));
    if (blob && blob.size <= TARGET_BYTES) break;
    quality -= 0.12;
  }
  const name = file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg";
  return { file: new File([blob!], name, { type: "image/jpeg" }), width, height };
}

export async function uploadFile(file: File, alt = "") {
  const prepared = await prepareFile(file);
  const fd = new FormData();
  fd.set("file", prepared.file);
  fd.set("filename", prepared.file.name);
  if (prepared.width) fd.set("width", String(prepared.width));
  if (prepared.height) fd.set("height", String(prepared.height));
  fd.set("alt", alt);
  return uploadMedia(fd);
}
