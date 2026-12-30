
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

if (
  !env.cloudinaryCloudName ||
  !env.cloudinaryApiKey ||
  !env.cloudinaryApiSecret
) {
  throw new Error('Cloudinary environment variables are missing');
}

cloudinary.config({
  cloud_name: env.cloudinaryCloudName,
  api_key: env.cloudinaryApiKey,
  api_secret: env.cloudinaryApiSecret,
});

const FOLDER = 'noteshub-resources';
const KEY_RE =
  /^(?:noteshub-resources\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;


export const storageRoot = env.storageDir;
export const incomingDir = path.join(storageRoot, '.incoming');

export async function ensureStorage() {
  await fs.mkdir(incomingDir, { recursive: true });
}

export function isValidKey(key) {
  return typeof key === 'string' && KEY_RE.test(key);
}

export async function safeUnlink(fullPath) {
  if (!fullPath) return;

  try {
    await fs.unlink(fullPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Temporary file cleanup failed:', error.code || 'unknown');
    }
  }
}

export async function safeDestroy(publicId) {
  if (!isValidKey(publicId)) return;

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'raw',
      type: 'private',
    });
  } catch (error) {
    console.error('Cloudinary cleanup failed:', error.message || error);
  }
}

export async function removeStored(key) {
  if (!isValidKey(key)) return;
  await safeDestroy(key);
}

export async function commitUpload(tempPath) {
  const publicId = `${FOLDER}/${randomUUID()}.pdf`;
  const uploadPath = `${tempPath}.pdf`;

  try {
    await fs.rename(tempPath, uploadPath);

    const result = await cloudinary.uploader.upload(uploadPath, {
      public_id: publicId,
      resource_type: 'raw',
      type: 'private',
      overwrite: false,
      use_filename: false,
      unique_filename: false,
    });

    if (!isValidKey(result.public_id)) {
      console.error('Unexpected Cloudinary public ID:', result.public_id);
      await safeDestroy(result.public_id);
      throw new Error('Unexpected Cloudinary public ID');
    }

    return result.public_id;
  } finally {
    await safeUnlink(uploadPath);
    await safeUnlink(tempPath);
  }
}

export function getSignedFileUrl(
  publicId,
  { attachment = false } = {},
) {
  if (!isValidKey(publicId)) {
    throw new Error('Invalid Cloudinary storage key');
  }

  return cloudinary.utils.private_download_url(publicId, 'pdf', {
    resource_type: 'raw',
    expires_at: Math.floor(Date.now() / 1000) + 300,
    attachment: Boolean(attachment),
  });
}

export function sanitizeFilename(name) {
  const base = String(name || 'document.pdf').split(/[\\/]/).pop();
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001F\u007F"<>|:*?]/g, '_').trim().slice(0, 150);
  const withExt = /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned || 'document'}.pdf`;
  return withExt.length > 4 ? withExt : 'document.pdf';
}

export function contentDisposition(type, filename) {
  const fallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/[\\"]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
