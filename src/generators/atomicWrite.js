import { open, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { registerTemporaryFile } from '../utils/cleanup.js';

export async function atomicWrite(filePath, data, { encoding = 'utf8' } = {}) {
  const temporaryPath = path.join(
    path.dirname(filePath),
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`
  );
  registerTemporaryFile(temporaryPath);

  let handle;
  try {
    handle = await open(temporaryPath, 'wx');
    await handle.writeFile(data, encoding);
    if (typeof handle.sync === 'function') await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temporaryPath, filePath);
  } catch (error) {
    if (handle) await handle.close();
    await unlink(temporaryPath).catch(() => {});
    throw error;
  }
}
