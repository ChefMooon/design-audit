import { unlink } from 'node:fs/promises';

const temporaryFiles = new Set();
let cleanupComplete = false;

export function registerTemporaryFile(filePath) {
  temporaryFiles.add(filePath);
  return filePath;
}

export async function cleanupTemporaryFiles() {
  if (cleanupComplete) return;
  cleanupComplete = true;

  await Promise.all([...temporaryFiles].map(async (filePath) => {
    try {
      await unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    } finally {
      temporaryFiles.delete(filePath);
    }
  }));
}

export function resetCleanupState() {
  cleanupComplete = false;
  temporaryFiles.clear();
}

export function installSignalHandlers({ exit = (code) => process.exit(code) } = {}) {
  let handled = false;

  const handleSignal = async () => {
    if (handled) return;
    handled = true;
    try {
      await cleanupTemporaryFiles();
    } finally {
      process.stderr.write('\nOperation cancelled by user.\n');
      exit(130);
    }
  };

  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);

  return () => {
    process.removeListener('SIGINT', handleSignal);
    process.removeListener('SIGTERM', handleSignal);
  };
}
