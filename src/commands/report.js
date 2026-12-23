/** Print what the build found that does not stop it. */
export function logDiagnostics(stats) {
  if (stats.missingFiles?.length > 0) {
    console.warn(`  Missing configured files (${stats.missingFiles.length}): ${stats.missingFiles.join(', ')}`);
  }
  if (stats.unknownContentKeys?.length > 0) {
    console.warn(`  Unknown content keys (${stats.unknownContentKeys.length}): ${stats.unknownContentKeys.join(', ')}`);
  }
  if (stats.contrastUnknown?.length > 0) {
    console.warn(`  Contrast pairs that could not be computed (${stats.contrastUnknown.length}): ${stats.contrastUnknown.join(', ')}`);
  }
  if (stats.inlineSkippedDynamic?.length > 0) {
    console.warn(`  Skipped dynamic inline SVGs (${stats.inlineSkippedDynamic.length}): ${stats.inlineSkippedDynamic.join(', ')}`);
  }
  if (stats.unverifiedIcons?.length > 0) {
    console.log(`  Unverified icon sizes (${stats.unverifiedIcons.length}): ${stats.unverifiedIcons.join(', ')}`);
  }
}
