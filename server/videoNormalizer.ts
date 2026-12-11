import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.mov',
  '.m4v',
  '.webm',
  '.mkv',
  '.avi',
  '.flv',
]);

interface VerifiedSignature {
  size: number;
  mtimeMs: number;
}

interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  pix_fmt?: string;
  duration?: string;
}

interface ProbeOutput {
  streams?: ProbeStream[];
  format?: {
    format_name?: string;
    duration?: string;
  };
}

const verifiedCache = new Map<string, VerifiedSignature>();
const inFlightByPath = new Map<string, Promise<string | null>>();
let ffmpegAvailable: boolean | null = null;

async function checkFfmpegTools(): Promise<boolean> {
  if (ffmpegAvailable !== null) return ffmpegAvailable;
  try {
    await Promise.all([
      execFileAsync('ffmpeg', ['-version'], { timeout: 5000 }),
      execFileAsync('ffprobe', ['-version'], { timeout: 5000 }),
    ]);
    ffmpegAvailable = true;
  } catch {
    ffmpegAvailable = false;
  }
  return ffmpegAvailable;
}

/**
 * Inspects top-level MP4 boxes directly so already-faststart files are verified in <1ms.
 * Returns true if `moov` appears before `mdat` (or if no `mdat` exists).
 */
async function hasMp4Faststart(filePath: string): Promise<boolean> {
  let handle: fsp.FileHandle | null = null;
  try {
    handle = await fsp.open(filePath, 'r');
    const stat = await handle.stat();
    const header = Buffer.alloc(16);
    let offset = 0;
    let sawMoov = false;

    while (offset + 8 <= stat.size) {
      const { bytesRead } = await handle.read(header, 0, 16, offset);
      if (bytesRead < 8) break;

      const size32 = header.readUInt32BE(0);
      const boxType = header.toString('ascii', 4, 8);

      let boxSize: number;
      if (size32 === 1) {
        if (bytesRead < 16) break;
        const size64 = Number(header.readBigUInt64BE(8));
        if (!Number.isFinite(size64) || size64 < 16) break;
        boxSize = size64;
      } else if (size32 === 0) {
        boxSize = stat.size - offset;
      } else {
        if (size32 < 8) break;
        boxSize = size32;
      }

      if (boxType === 'moov') {
        sawMoov = true;
        return true;
      }
      if (boxType === 'mdat') {
        return sawMoov;
      }

      offset += boxSize;
    }
    return false;
  } catch {
    return false;
  } finally {
    if (handle) {
      await handle.close().catch(() => {});
    }
  }
}

async function probeMedia(filePath: string): Promise<ProbeOutput | null> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-print_format',
        'json',
        '-show_streams',
        '-show_format',
        filePath,
      ],
      { timeout: 15_000, maxBuffer: 1024 * 1024 }
    );
    return JSON.parse(stdout) as ProbeOutput;
  } catch {
    return null;
  }
}

function isWebCompatibleProbe(probe: ProbeOutput | null): {
  ok: boolean;
  canStreamCopy: boolean;
} {
  if (!probe?.streams || probe.streams.length === 0) {
    return { ok: false, canStreamCopy: false };
  }
  const videoStream = probe.streams.find((s) => s.codec_type === 'video');
  if (!videoStream) {
    return { ok: false, canStreamCopy: false };
  }
  const audioStream = probe.streams.find((s) => s.codec_type === 'audio');

  const videoReady =
    videoStream.codec_name === 'h264' && videoStream.pix_fmt === 'yuv420p';
  const audioReady = !audioStream || audioStream.codec_name === 'aac';
  const canStreamCopy = videoReady && audioReady;

  const formatNames = (probe.format?.format_name || '').split(',');
  const isMp4Format = formatNames.includes('mp4');

  return {
    ok: canStreamCopy && isMp4Format,
    canStreamCopy,
  };
}

function isTempArtifact(name: string): boolean {
  return name.startsWith('.norm_tmp_') || name.startsWith('.');
}

async function normalizeSingleVideoInternal(filePath: string): Promise<string | null> {
  if (!fs.existsSync(filePath)) return null;
  const parsed = path.parse(filePath);
  if (isTempArtifact(parsed.base)) return null;
  const ext = parsed.ext.toLowerCase();
  if (!VIDEO_EXTENSIONS.has(ext)) return null;

  let stat: fs.Stats;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size === 0) return null;

  const targetMp4Path =
    ext === '.mp4' ? filePath : path.join(parsed.dir, `${parsed.name}.mp4`);

  const cached = verifiedCache.get(filePath);
  if (
    cached &&
    cached.size === stat.size &&
    cached.mtimeMs === stat.mtimeMs &&
    ext === '.mp4'
  ) {
    return targetMp4Path;
  }

  const toolsOk = await checkFfmpegTools();
  if (!toolsOk) {
    return ext === '.mp4' ? filePath : null;
  }

  const faststartOk = ext === '.mp4' ? await hasMp4Faststart(filePath) : false;
  const probe = await probeMedia(filePath);
  const compat = isWebCompatibleProbe(probe);

  if (ext === '.mp4' && faststartOk && compat.ok) {
    verifiedCache.set(filePath, { size: stat.size, mtimeMs: stat.mtimeMs });
    return filePath;
  }

  if (!probe?.streams?.some((s) => s.codec_type === 'video')) {
    return null;
  }

  const tmpOut = path.join(
    parsed.dir,
    `.norm_tmp_${process.pid}_${Date.now()}_${parsed.name}.mp4`
  );

  const ffmpegArgs = compat.canStreamCopy
    ? [
        '-y',
        '-i',
        filePath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        tmpOut,
      ]
    : [
        '-y',
        '-i',
        filePath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-profile:v',
        'high',
        '-level',
        '4.1',
        '-preset',
        'fast',
        '-crf',
        '20',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        tmpOut,
      ];

  try {
    await execFileAsync('ffmpeg', ffmpegArgs, {
      timeout: 120_000,
      maxBuffer: 4 * 1024 * 1024,
    });

    const outStat = await fsp.stat(tmpOut);
    if (outStat.size <= 0) {
      await fsp.unlink(tmpOut).catch(() => {});
      return null;
    }

    const verifyFast = await hasMp4Faststart(tmpOut);
    const verifyProbe = await probeMedia(tmpOut);
    if (!verifyFast || !isWebCompatibleProbe(verifyProbe).ok) {
      await fsp.unlink(tmpOut).catch(() => {});
      return null;
    }

    await fsp.rename(tmpOut, targetMp4Path);
    if (targetMp4Path !== filePath) {
      await fsp.unlink(filePath).catch(() => {});
      verifiedCache.delete(filePath);
    }

    const finalStat = await fsp.stat(targetMp4Path);
    verifiedCache.set(targetMp4Path, {
      size: finalStat.size,
      mtimeMs: finalStat.mtimeMs,
    });
    console.log(
      `[video-normalizer] 已自動轉換為網頁串流格式 (+faststart H.264/AAC): ${path.basename(targetMp4Path)}`
    );
    return targetMp4Path;
  } catch (err) {
    await fsp.unlink(tmpOut).catch(() => {});
    console.warn(
      `[video-normalizer] 轉換影片失敗 (${path.basename(filePath)}):`,
      err instanceof Error ? err.message : String(err)
    );
    return ext === '.mp4' ? filePath : null;
  }
}

export function normalizeVideoFile(filePath: string): Promise<string | null> {
  const absPath = path.resolve(filePath);
  const existing = inFlightByPath.get(absPath);
  if (existing) return existing;

  const job = normalizeSingleVideoInternal(absPath).finally(() => {
    inFlightByPath.delete(absPath);
  });
  inFlightByPath.set(absPath, job);
  return job;
}

export async function normalizeAllVideosInDir(dirPath: string): Promise<void> {
  if (!fs.existsSync(dirPath)) return;
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || isTempArtifact(entry.name)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!VIDEO_EXTENSIONS.has(ext)) continue;
    await normalizeVideoFile(path.join(dirPath, entry.name));
  }
}

export async function ensureVideoFileReady(
  dirPath: string,
  requestedName: string
): Promise<string | null> {
  const cleanName = path.basename(requestedName);
  if (!cleanName || isTempArtifact(cleanName)) return null;
  const directPath = path.join(dirPath, cleanName);
  if (fs.existsSync(directPath)) {
    return normalizeVideoFile(directPath);
  }
  // If an .mp4 was requested, check if a newly imported non-mp4 source shares the base name
  const parsed = path.parse(cleanName);
  if (parsed.ext.toLowerCase() === '.mp4') {
    for (const altExt of VIDEO_EXTENSIONS) {
      if (altExt === '.mp4') continue;
      const candidate = path.join(dirPath, `${parsed.name}${altExt}`);
      if (fs.existsSync(candidate)) {
        return normalizeVideoFile(candidate);
      }
    }
  }
  return null;
}

export function watchVideosInDir(dirPath: string): fs.FSWatcher | null {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const pendingTimers = new Map<string, NodeJS.Timeout>();

    const watcher = fs.watch(dirPath, (_eventType, filename) => {
      if (!filename || isTempArtifact(filename)) return;
      const ext = path.extname(filename).toLowerCase();
      if (!VIDEO_EXTENSIONS.has(ext)) return;

      const fullPath = path.join(dirPath, filename);
      const prevTimer = pendingTimers.get(fullPath);
      if (prevTimer) clearTimeout(prevTimer);

      const timer = setTimeout(() => {
        pendingTimers.delete(fullPath);
        if (fs.existsSync(fullPath)) {
          void normalizeVideoFile(fullPath);
        }
      }, 350);
      pendingTimers.set(fullPath, timer);
    });

    return watcher;
  } catch {
    return null;
  }
}
