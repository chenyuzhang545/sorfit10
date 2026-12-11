import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MAX_IMAGE_DIMENSION = 1600;

const WEB_NATIVE_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const CONVERT_TO_JPG_EXTENSIONS = new Set([
  '.heic',
  '.heif',
  '.avif',
  '.bmp',
  '.tif',
  '.tiff',
  '.jfif',
  '.ppm',
  '.pgm',
  '.pbm',
  '.tga',
  '.ico',
]);
const ALL_SUPPORTED_IMAGE_EXTENSIONS = new Set([
  ...WEB_NATIVE_IMAGE_EXTENSIONS,
  ...CONVERT_TO_JPG_EXTENSIONS,
]);

interface VerifiedSignature {
  size: number;
  mtimeMs: number;
}

interface ImageProbe {
  format: string;
  width: number;
  height: number;
  colorspace: string;
  orientation: string;
  frameCount: number;
}

const verifiedCache = new Map<string, VerifiedSignature>();
const inFlightByPath = new Map<string, Promise<string | null>>();
let magickToolsAvailable: boolean | null = null;
let ffmpegAvailable: boolean | null = null;

async function checkImageMagickTools(): Promise<boolean> {
  if (magickToolsAvailable !== null) return magickToolsAvailable;
  try {
    await Promise.all([
      execFileAsync('identify', ['-version'], { timeout: 5000 }),
      execFileAsync('convert', ['-version'], { timeout: 5000 }),
    ]);
    magickToolsAvailable = true;
  } catch {
    magickToolsAvailable = false;
  }
  return magickToolsAvailable;
}

async function checkFfmpegTool(): Promise<boolean> {
  if (ffmpegAvailable !== null) return ffmpegAvailable;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    ffmpegAvailable = true;
  } catch {
    ffmpegAvailable = false;
  }
  return ffmpegAvailable;
}

function isTempArtifact(name: string): boolean {
  return name.startsWith('.norm_tmp_') || name.startsWith('.');
}

async function probeImageWithMagick(filePath: string): Promise<ImageProbe | null> {
  try {
    const { stdout } = await execFileAsync(
      'identify',
      ['-format', '%m|%w|%h|%[colorspace]|%[orientation]\\n', filePath],
      { timeout: 10_000, maxBuffer: 512 * 1024 }
    );
    const lines = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return null;
    const parts = lines[0].split('|');
    if (parts.length < 5) return null;
    const width = Number(parts[1]);
    const height = Number(parts[2]);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return null;
    }
    return {
      format: (parts[0] || '').toUpperCase(),
      width,
      height,
      colorspace: (parts[3] || '').toUpperCase(),
      orientation: parts[4] || 'Undefined',
      frameCount: lines.length,
    };
  } catch {
    return null;
  }
}

function isAlreadyWebOptimal(ext: string, probe: ImageProbe): boolean {
  if (CONVERT_TO_JPG_EXTENSIONS.has(ext)) return false;

  // Animated GIFs with >1 frame should be kept intact unless oversized
  if (ext === '.gif' && probe.frameCount > 1) {
    return probe.width <= MAX_IMAGE_DIMENSION && probe.height <= MAX_IMAGE_DIMENSION;
  }

  const expectedFormats: Record<string, string[]> = {
    '.jpg': ['JPEG', 'JPG'],
    '.jpeg': ['JPEG', 'JPG'],
    '.png': ['PNG'],
    '.webp': ['WEBP'],
    '.gif': ['GIF'],
  };
  const validFormats = expectedFormats[ext] ?? [];
  if (!validFormats.includes(probe.format)) {
    return false;
  }

  // Must not have un-applied EXIF rotation
  const cleanOrient = probe.orientation.trim().toLowerCase();
  if (cleanOrient && cleanOrient !== 'undefined' && cleanOrient !== 'topleft' && cleanOrient !== '1') {
    return false;
  }

  // Colorspace must be web-safe (sRGB / Gray) — CMYK or exotic spaces fail in many browsers
  const cs = probe.colorspace;
  if (cs && cs !== 'SRGB' && cs !== 'RGB' && cs !== 'GRAY') {
    return false;
  }

  if (probe.width > MAX_IMAGE_DIMENSION || probe.height > MAX_IMAGE_DIMENSION) {
    return false;
  }

  return true;
}

function getTargetNormalizedPath(filePath: string): { targetPath: string; targetExt: string } {
  const parsed = path.parse(filePath);
  const ext = parsed.ext.toLowerCase();
  if (CONVERT_TO_JPG_EXTENSIONS.has(ext)) {
    return {
      targetPath: path.join(parsed.dir, `${parsed.name}.jpg`),
      targetExt: '.jpg',
    };
  }
  return {
    targetPath: filePath,
    targetExt: ext,
  };
}

async function convertWithMagick(
  sourcePath: string,
  tmpOutPath: string,
  targetExt: string,
  isAnimatedGif: boolean
): Promise<boolean> {
  const args: string[] = [sourcePath];

  if (isAnimatedGif) {
    args.push('-coalesce', '-resize', `${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}>`, '-layers', 'Optimize');
  } else {
    args.push(
      '-auto-orient',
      '-colorspace',
      'sRGB',
      '-strip',
      '-resize',
      `${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}>`
    );
    if (targetExt === '.jpg' || targetExt === '.jpeg') {
      args.push('-quality', '90', '-interlace', 'Plane');
    } else if (targetExt === '.webp') {
      args.push('-quality', '90');
    }
  }

  args.push(tmpOutPath);

  await execFileAsync('convert', args, {
    timeout: 45_000,
    maxBuffer: 2 * 1024 * 1024,
  });

  const stat = await fsp.stat(tmpOutPath);
  if (stat.size <= 0) return false;
  const verify = await probeImageWithMagick(tmpOutPath);
  return Boolean(verify && verify.width > 0 && verify.height > 0);
}

async function convertWithFfmpeg(sourcePath: string, tmpOutPath: string): Promise<boolean> {
  const hasFfmpeg = await checkFfmpegTool();
  if (!hasFfmpeg) return false;

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      sourcePath,
      '-frames:v',
      '1',
      '-vf',
      `scale='min(${MAX_IMAGE_DIMENSION},iw)':'min(${MAX_IMAGE_DIMENSION},ih)':force_original_aspect_ratio=decrease`,
      '-q:v',
      '2',
      tmpOutPath,
    ],
    {
      timeout: 45_000,
      maxBuffer: 2 * 1024 * 1024,
    }
  );
  const stat = await fsp.stat(tmpOutPath);
  return stat.size > 0;
}

async function normalizeSingleImageInternal(filePath: string): Promise<string | null> {
  if (!fs.existsSync(filePath)) return null;
  const parsed = path.parse(filePath);
  if (isTempArtifact(parsed.base)) return null;
  const ext = parsed.ext.toLowerCase();
  if (!ALL_SUPPORTED_IMAGE_EXTENSIONS.has(ext)) return null;

  let stat: fs.Stats;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size === 0) return null;

  const { targetPath, targetExt } = getTargetNormalizedPath(filePath);
  const cached = verifiedCache.get(filePath);
  if (
    cached &&
    cached.size === stat.size &&
    cached.mtimeMs === stat.mtimeMs &&
    targetPath === filePath
  ) {
    return targetPath;
  }

  const magickOk = await checkImageMagickTools();
  if (!magickOk) {
    if (WEB_NATIVE_IMAGE_EXTENSIONS.has(ext)) {
      return filePath;
    }
    const tmpFallback = path.join(
      parsed.dir,
      `.norm_tmp_${process.pid}_${Date.now()}_${parsed.name}${targetExt}`
    );
    try {
      const ok = await convertWithFfmpeg(filePath, tmpFallback);
      if (!ok) {
        await fsp.unlink(tmpFallback).catch(() => {});
        return null;
      }
      await fsp.rename(tmpFallback, targetPath);
      if (targetPath !== filePath) {
        await fsp.unlink(filePath).catch(() => {});
        verifiedCache.delete(filePath);
      }
      const finalStat = await fsp.stat(targetPath);
      verifiedCache.set(targetPath, { size: finalStat.size, mtimeMs: finalStat.mtimeMs });
      console.log(`[image-normalizer] 已轉換圖片為可用格式: ${path.basename(targetPath)}`);
      return targetPath;
    } catch {
      await fsp.unlink(tmpFallback).catch(() => {});
      return null;
    }
  }

  const probe = await probeImageWithMagick(filePath);
  if (probe && isAlreadyWebOptimal(ext, probe)) {
    verifiedCache.set(filePath, { size: stat.size, mtimeMs: stat.mtimeMs });
    return filePath;
  }

  const tmpOut = path.join(
    parsed.dir,
    `.norm_tmp_${process.pid}_${Date.now()}_${parsed.name}${targetExt}`
  );
  const isAnimatedGif = ext === '.gif' && Boolean(probe && probe.frameCount > 1);

  try {
    let ok = false;
    try {
      ok = await convertWithMagick(filePath, tmpOut, targetExt, isAnimatedGif);
    } catch {
      ok = false;
    }
    if (!ok && !isAnimatedGif) {
      ok = await convertWithFfmpeg(filePath, tmpOut);
    }
    if (!ok) {
      await fsp.unlink(tmpOut).catch(() => {});
      return WEB_NATIVE_IMAGE_EXTENSIONS.has(ext) ? filePath : null;
    }

    await fsp.rename(tmpOut, targetPath);
    if (targetPath !== filePath) {
      await fsp.unlink(filePath).catch(() => {});
      verifiedCache.delete(filePath);
    }

    const finalStat = await fsp.stat(targetPath);
    verifiedCache.set(targetPath, {
      size: finalStat.size,
      mtimeMs: finalStat.mtimeMs,
    });
    console.log(
      `[image-normalizer] 已自動調整圖片為網頁可用格式: ${path.basename(filePath)} -> ${path.basename(targetPath)}`
    );
    return targetPath;
  } catch (err) {
    await fsp.unlink(tmpOut).catch(() => {});
    console.warn(
      `[image-normalizer] 調整圖片失敗 (${path.basename(filePath)}):`,
      err instanceof Error ? err.message : String(err)
    );
    return WEB_NATIVE_IMAGE_EXTENSIONS.has(ext) ? filePath : null;
  }
}

export function normalizeImageFile(filePath: string): Promise<string | null> {
  const absPath = path.resolve(filePath);
  const existing = inFlightByPath.get(absPath);
  if (existing) return existing;

  const job = normalizeSingleImageInternal(absPath).finally(() => {
    inFlightByPath.delete(absPath);
  });
  inFlightByPath.set(absPath, job);
  return job;
}

export async function normalizeAllImagesInDir(dirPath: string): Promise<void> {
  if (!fs.existsSync(dirPath)) return;
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || isTempArtifact(entry.name)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALL_SUPPORTED_IMAGE_EXTENSIONS.has(ext)) continue;
    await normalizeImageFile(path.join(dirPath, entry.name));
  }
}

export async function ensureImageFileReady(
  dirPath: string,
  requestedName: string
): Promise<string | null> {
  const cleanName = path.basename(requestedName);
  if (!cleanName || isTempArtifact(cleanName)) return null;

  const directPath = path.join(dirPath, cleanName);
  if (fs.existsSync(directPath)) {
    const ext = path.extname(cleanName).toLowerCase();
    if (!ALL_SUPPORTED_IMAGE_EXTENSIONS.has(ext)) return null;
    return normalizeImageFile(directPath);
  }

  // If a .jpg was requested, check if a newly imported unconverted image shares the same base name
  const parsed = path.parse(cleanName);
  if (parsed.ext.toLowerCase() === '.jpg') {
    for (const altExt of CONVERT_TO_JPG_EXTENSIONS) {
      const candidate = path.join(dirPath, `${parsed.name}${altExt}`);
      if (fs.existsSync(candidate)) {
        return normalizeImageFile(candidate);
      }
    }
  }
  return null;
}

export function watchImagesInDir(dirPath: string): fs.FSWatcher | null {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const pendingTimers = new Map<string, NodeJS.Timeout>();

    const watcher = fs.watch(dirPath, (_eventType, filename) => {
      if (!filename || isTempArtifact(filename)) return;
      const ext = path.extname(filename).toLowerCase();
      if (!ALL_SUPPORTED_IMAGE_EXTENSIONS.has(ext)) return;

      const fullPath = path.join(dirPath, filename);
      const prevTimer = pendingTimers.get(fullPath);
      if (prevTimer) clearTimeout(prevTimer);

      const timer = setTimeout(() => {
        pendingTimers.delete(fullPath);
        if (fs.existsSync(fullPath)) {
          void normalizeImageFile(fullPath);
        }
      }, 350);
      pendingTimers.set(fullPath, timer);
    });

    return watcher;
  } catch {
    return null;
  }
}
