import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  extractTokens,
  extractAllDefinedVars,
  extractRuntimeDefinedVars,
  extractUndefinedVars,
  extractHardcodedColors,
  extractLoadedFontFaces,
  extractLinkedFonts,
  extractStylesheetHrefs,
  loadCssWithImports,
  hasOpaqueFontLinks,
  extractImportedFontPackages,
  extractDeclaredFonts,
  findUnloadedFonts,
  extractWeightsUsed,
  parseCssRules,
  extractCssPropertyValue,
  extractDeclaredFontFamiliesForSelector,
  extractDeclaredFontSizePx,
  extractSvgCssRules,
  extractPreflightTypography,
  findUnreferencedAssets,
  resolveTokenMap,
  listSourceFiles,
} from './css-extract.mjs';
import { evaluateContrastPairs } from './contrast.mjs';
import { readBuiltCss } from './built-css.mjs';
import {
  extractPackageIconImports,
  renderPackageIcons,
  extractSvgFiles,
  extractStaticInlineSvgs,
} from './icons-extract.mjs';
import { measureTypography, measureIconSizes, checkBuiltAppFreshness, needsBuiltApp } from './measure.mjs';
import { renderSpecimenHtml } from './render.mjs';
import { diffLines } from './diff.mjs';

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function resolveFromRepo(repoRoot, relPath) {
  const direct = path.join(repoRoot, relPath);
  if (fs.existsSync(direct)) return direct;
  if (relPath.startsWith('node_modules/') || relPath.startsWith('node_modules\\')) {
    const pkgSpec = relPath.replace(/^node_modules[/\\]/, '').replace(/\\/g, '/');
    try {
      const requireFromRepo = createRequire(path.join(repoRoot, 'package.json'));
      return requireFromRepo.resolve(pkgSpec);
    } catch {
      return null;
    }
  }
  return null;
}

function readOptionalFiles(repoRoot, relPaths) {
  const files = [];
  const missing = [];
  for (const relPath of relPaths || []) {
    const absPath = resolveFromRepo(repoRoot, relPath);
    if (absPath) files.push({ absPath, relPath });
    else missing.push(relPath);
  }
  return { files, missing };
}

function findUnknownContentKeys(content = {}) {
  const unknown = [];
  const check = (obj, allowed, prefix = '') => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    for (const key of Object.keys(obj)) {
      if (!allowed.has(key)) unknown.push(prefix ? `${prefix}.${key}` : key);
    }
  };
  check(content, new Set(['title', 'lead', 'checkedDate', 'checkedNote', 'copyHeader', 'nav', 'findings', 'decisions', 'typography', 'colours', 'icons']));
  check(content.decisions, new Set(['heading', 'lead', 'items', 'proposalIconSwap']), 'decisions');
  check(content.typography, new Set(['heading', 'lead', 'sections', 'weights', 'runtimeNote']), 'typography');
  check(content.typography?.weights, new Set(['sectionId', 'title', 'meta', 'names', 'sampleText']), 'typography.weights');
  for (let i = 0; i < (content.typography?.sections || []).length; i += 1) {
    check(content.typography.sections[i], new Set(['sectionId', 'id', 'title', 'meta', 'rows']), `typography.sections[${i}]`);
  }
  check(content.colours, new Set(['heading', 'lead', 'tokenUsage', 'tokenNote', 'extraSection', 'driftNote']), 'colours');
  check(content.icons, new Set(['heading', 'lead', 'compareSection', 'compareGroups', 'libraryIconMeta', 'svgDirectoryMeta', 'inlineAutoMeta', 'inlineHandListed', 'glyphs', 'brandCards', 'notes']), 'icons');
  return unknown;
}

function resolvePairColorSpec(spec, cssRules) {
  if (typeof spec === 'string') return spec;
  if (spec && typeof spec === 'object' && spec.selector && spec.prop) {
    const val = extractCssPropertyValue(cssRules, spec.selector, spec.prop);
    if (val) {
      if (spec.extractColor) {
        const cm = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/.exec(val);
        if (cm) return cm[0];
      }
      return val;
    }
    if (spec.fallback) return spec.fallback;
    throw new Error(`Contrast pair CSS lookup failed: selector "${spec.selector}" property "${spec.prop}" not found.`);
  }
  return '';
}

function normalizeSvgAttrValue(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}

function verifyHandListedInlineSvgs(repoRoot, handListed, svgCssRules = new Map()) {
  const issues = [];
  for (const item of handListed) {
    if (!item.sourceFile) continue;
    const abs = path.join(repoRoot, item.sourceFile);
    if (!fs.existsSync(abs)) {
      issues.push(`Hand-listed inline SVG "${item.name}" references missing file: ${item.sourceFile}`);
      continue;
    }
    const text = fs.readFileSync(abs, 'utf8');
    const normalizedText = normalizeSvgAttrValue(text);
    if (item.strokeWidth) {
      const escaped = String(item.strokeWidth).replace('.', '\\.');
      const re = new RegExp(`stroke(?:-width|Width)\\s*=\\s*(?:["']${escaped}["']|\\{\\s*${escaped}\\s*\\})`);
      const cssSw = item.cssClass ? svgCssRules.get(item.cssClass)?.['stroke-width'] : undefined;
      if (!re.test(text) && cssSw !== String(item.strokeWidth)) {
        issues.push(`Hand-listed inline SVG "${item.name}" stroke-width="${item.strokeWidth}" no longer matches ${item.sourceFile}${item.cssClass ? ` or .${item.cssClass} svg` : ''}`);
      }
    }
    if (item.viewBox) {
      const escapedVb = normalizeSvgAttrValue(item.viewBox).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const vbRe = new RegExp(`viewBox\\s*=\\s*["']${escapedVb}["']`);
      if (!vbRe.test(normalizedText)) {
        issues.push(`Hand-listed inline SVG "${item.name}" viewBox="${item.viewBox}" no longer matches ${item.sourceFile}`);
      }
    }
    if (item.size && item.cssClass) {
      const cssWidth = svgCssRules.get(item.cssClass)?.width;
      if (cssWidth && String(cssWidth) !== String(item.size)) {
        issues.push(`Hand-listed inline SVG "${item.name}" size=${item.size}px no longer matches .${item.cssClass} svg width=${cssWidth}px`);
      }
    }
    const svgsToCheck = Array.isArray(item.svgs) && item.svgs.length > 0
      ? item.svgs
      : (item.svg ? [item.svg] : []);
    for (const svgStr of svgsToCheck) {
      for (const dm of svgStr.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)) {
        const d = normalizeSvgAttrValue(dm[1]);
        if (!normalizedText.includes(d)) {
          issues.push(`Hand-listed inline SVG "${item.name}" path d="${d}" no longer matches ${item.sourceFile}`);
        }
      }
      for (const pm of svgStr.matchAll(/<(rect|circle|ellipse|line|polyline|polygon)\b([^>]*?)\/?>/g)) {
        const tag = pm[1];
        const attrs = pm[2];
        const attrPairs = [...attrs.matchAll(/\b([a-zA-Z0-9-]+)="([^"]+)"/g)].map(([, k, v]) => ({
          k,
          v: normalizeSvgAttrValue(v),
        }));
        if (attrPairs.length === 0) continue;
        const missing = attrPairs.filter(({ k, v }) => {
          const camel = k.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          return !normalizedText.includes(`${k}="${v}"`) && !normalizedText.includes(`${camel}="${v}"`);
        }).map(({ k, v }) => `${k}="${v}"`);
        if (missing.length > 0) {
          issues.push(`Hand-listed inline SVG "${item.name}" <${tag}> attributes (${missing.join(', ')}) no longer match ${item.sourceFile}`);
        }
      }
    }
  }
  return issues;
}

function findUnlistedInlineSvgFiles(repoRoot, config, autoFiles, handListed) {
  const dirs = config.sources?.inlineSvgDirs || [];
  if (dirs.length === 0) return [];
  const excluded = new Set(config.sources?.nonIconSvgFiles || []);
  const known = new Set(autoFiles || []);
  for (const h of handListed || []) {
    if (h.sourceFile) known.add(h.sourceFile);
  }
  const files = listSourceFiles(repoRoot, dirs, config.sources?.excludePatterns || [], ['.tsx', '.jsx']);
  const unlisted = [];
  for (const f of files) {
    if (excluded.has(f.relPath) || known.has(f.relPath)) continue;
    const text = fs.readFileSync(f.absPath, 'utf8');
    if (/<svg\b/.test(text)) unlisted.push(f.relPath);
  }
  return unlisted.sort();
}

export async function buildSpecimen(repoRoot, options = {}) {
  const configPath = path.resolve(repoRoot, options.configPath || 'docs/design/specimen.config.json');
  const contentPath = path.resolve(repoRoot, options.contentPath || 'docs/design/specimen-content.json');
  const config = readJson(configPath);
  const content = readJson(contentPath);
  const outputPath = path.resolve(repoRoot, options.outputPath || config.output);

  // 1. CSS & tokens
  const listedCss = readOptionalFiles(repoRoot, config.sources?.cssFiles);
  const { texts: cssTexts, files: cssFiles, missing: missingImports } = loadCssWithImports(repoRoot, listedCss.files);
  const cssRules = parseCssRules(cssTexts);
  const svgCssRules = extractSvgCssRules(cssTexts);

  const tokenFileAbs = path.join(repoRoot, config.css?.tokenFile || 'src/index.css');
  const tokenCss = fs.existsSync(tokenFileAbs) ? fs.readFileSync(tokenFileAbs, 'utf8') : '';
  const tokenOptions = {
    lightSelector: config.css?.lightSelector,
    darkSelector: config.css?.darkSelector,
    baseDir: path.dirname(tokenFileAbs),
    rootDir: repoRoot,
  };
  const tokens = extractTokens(tokenCss, config.css?.tokenPrefix || '--', tokenOptions);
  // Tokens may refer to custom properties outside the prefix, so resolve against all of them.
  const tokenMaps = resolveTokenMap(extractTokens(tokenCss, '--', tokenOptions));

  const indexHtmlPath = path.join(repoRoot, 'index.html');
  const indexHtmlText = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';

  const srcFiles = listSourceFiles(
    repoRoot,
    config.sources?.codeDirs || ['src'],
    config.sources?.excludePatterns || [],
  );
  const codeFiles = srcFiles.filter((f) => /\.(tsx?|jsx?)$/.test(f.relPath));

  const { files: fontCssFiles, missing: missingFontCssFiles } = readOptionalFiles(repoRoot, config.css?.fontCssFiles);
  const missingFiles = [...listedCss.missing, ...missingImports, ...missingFontCssFiles];
  if (config.css?.tokenFile && !fs.existsSync(tokenFileAbs)) missingFiles.push(config.css.tokenFile);
  const opaqueFontLink = hasOpaqueFontLinks(indexHtmlText);
  const loadedFonts = Array.from(new Set([
    ...extractLoadedFontFaces([
      ...loadCssWithImports(repoRoot, fontCssFiles).texts,
      ...cssTexts,
    ]),
    ...extractLinkedFonts(indexHtmlText),
    ...extractImportedFontPackages(codeFiles, cssFiles.map((f) => fs.readFileSync(f.absPath, 'utf8'))),
  ])).sort();

  const definedVars = extractAllDefinedVars(cssTexts);
  const runtimeDefinedVars = extractRuntimeDefinedVars(codeFiles);
  const undefinedVars = extractUndefinedVars(
    [...cssFiles, ...codeFiles],
    definedVars,
    config.css?.ignoredUndefinedVarPrefixes || [],
    runtimeDefinedVars,
  );
  const hardcoded = extractHardcodedColors(cssFiles, codeFiles);
  const weightsUsed = extractWeightsUsed(cssTexts, codeFiles, {
    tailwindWeightClasses: config.sources?.tailwindWeightClasses === true,
  });
  const declaredFonts = extractDeclaredFonts([...cssFiles, ...codeFiles]);
  const missingFontsRaw = findUnloadedFonts(declaredFonts, loadedFonts);
  const unloadedFonts = opaqueFontLink ? [] : missingFontsRaw;
  const unconfirmedFonts = opaqueFontLink ? missingFontsRaw : [];

  const searchFiles = fs.existsSync(indexHtmlPath)
    ? [...srcFiles, { absPath: indexHtmlPath, relPath: 'index.html' }]
    : srcFiles;
  const unreferencedAssets = findUnreferencedAssets(
    repoRoot,
    config.sources?.candidateUnusedAssets || [],
    searchFiles,
  );

  let preflightAbs = '';
  if (config.css?.preflightPath) {
    const resolvedPreflight = resolveFromRepo(repoRoot, config.css.preflightPath);
    if (resolvedPreflight) preflightAbs = resolvedPreflight;
    else missingFiles.push(config.css.preflightPath);
  }
  const preflightCss = extractPreflightTypography(preflightAbs);
  const unknownContentKeys = findUnknownContentKeys(content);

  // 2. Contrast (resolve any CSS selector-backed colours dynamically)
  const resolvedPairs = (config.colours?.contrastPairs || []).map((pair) => ({
    ...pair,
    lightFg: resolvePairColorSpec(pair.lightFg, cssRules),
    lightBg: resolvePairColorSpec(pair.lightBg, cssRules),
    darkFg: resolvePairColorSpec(pair.darkFg, cssRules),
    darkBg: resolvePairColorSpec(pair.darkBg, cssRules),
  }));
  const contrastResults = evaluateContrastPairs(resolvedPairs, tokenMaps);

  // 3. Measure typography and icon sizes in Edge from built app
  let measurements = options.measurements || {};
  let measuredIconSizes = options.measuredIconSizes || {};
  if (!options.skipMeasure && !options.measurements) {
    measurements = await measureTypography(repoRoot, config);
  }
  if (!options.skipMeasure && !options.measuredIconSizes) {
    measuredIconSizes = await measureIconSizes(repoRoot, config);
  }

  // Detect any measured selector whose rendered font-size disagrees with its CSS-declared px size,
  // or whose CSS-declared font family is not loaded.
  const fontSizeMismatches = [];
  const unloadedFontsByTarget = {};
  const loadedFontLower = new Set(loadedFonts.map((f) => f.toLowerCase()));
  for (const [id, m] of Object.entries(measurements)) {
    if (!m || !m.found || !m.selector) continue;
    if (loadedFonts.length > 0) {
      const declFamilies = extractDeclaredFontFamiliesForSelector(cssRules, m.selector);
      const missingFamilies = declFamilies.filter((fam) => !loadedFontLower.has(fam.toLowerCase()));
      if (missingFamilies.length > 0) unloadedFontsByTarget[id] = missingFamilies;
    }
    if (!m.fontSize?.endsWith('px')) continue;
    const declared = extractDeclaredFontSizePx(cssRules, m.selector);
    if (!declared) continue;
    const renderedPx = parseFloat(m.fontSize);
    if (Number.isFinite(renderedPx) && Math.abs(renderedPx - declared.declaredPx) > 0.5) {
      fontSizeMismatches.push({
        id,
        selector: m.selector,
        declaredPx: declared.declaredPx,
        renderedPx: Math.round(renderedPx * 100) / 100,
        raw: declared.raw,
      });
    }
  }

  // 4. Icons
  const packageIcons = [];
  const unverifiedIcons = [];
  for (const lib of config.icons?.libraries || []) {
    const imports = extractPackageIconImports(codeFiles, lib.packageName);
    const rendered = await renderPackageIcons(repoRoot, lib, imports, measuredIconSizes);
    for (const icon of rendered.icons) {
      if (icon.sizeUnverified) unverifiedIcons.push(`${lib.id}:${icon.name}`);
    }
    packageIcons.push({
      ...lib,
      version: rendered.version,
      icons: rendered.icons,
    });
  }

  const svgFileGroups = (config.icons?.svgDirectories || []).map((dirCfg) => ({
    ...dirCfg,
    icons: extractSvgFiles(repoRoot, dirCfg),
  }));

  const autoInline = extractStaticInlineSvgs(
    repoRoot,
    config.icons?.inlineAutoExtractFiles || [],
    content.icons?.inlineAutoMeta || {},
    svgCssRules,
  );
  const handListedInline = (content.icons?.inlineHandListed || []).map((item) => ({
    ...item,
    autoExtracted: false,
  }));
  const handListedIssues = verifyHandListedInlineSvgs(repoRoot, handListedInline, svgCssRules);
  const unlistedInlineFiles = findUnlistedInlineSvgFiles(
    repoRoot,
    config,
    config.icons?.inlineAutoExtractFiles || [],
    handListedInline,
  );
  const inlineIcons = [...handListedInline, ...autoInline.extracted];

  const useBuilt = config.css?.useBuiltCss === true || !(config.css?.specimenLinks?.length);
  const built = useBuilt ? readBuiltCss(repoRoot, config, outputPath, extractStylesheetHrefs) : null;
  const specimenCss = built && (built.styles.length || built.links.length)
    ? { specimenLinks: built.links, specimenStyles: built.styles }
    : { specimenLinks: config.css?.specimenLinks || [], specimenStyles: [] };

  const html = renderSpecimenHtml({
    config: {
      ...config,
      css: { ...config.css, ...specimenCss },
    },
    content,
    data: {
      tokens,
      tokenMaps,
      undefinedVars,
      hardcoded,
      weightsUsed,
      loadedFonts,
      declaredFonts,
      unloadedFonts,
      unconfirmedFonts,
      unreferencedAssets,
      contrastResults,
      packageIcons,
      svgFileGroups,
      inlineIcons,
      measurements,
      fontSizeMismatches,
      unloadedFontsByTarget,
    },
    preflightCss,
  });

  return {
    html,
    outputPath,
    stats: {
      tokens: tokens.length,
      undefinedVars: undefinedVars.length,
      cssLiterals: hardcoded.cssLiterals.length,
      tsHexes: hardcoded.tsHexes.length,
      unloadedFonts: unloadedFonts.map((f) => f.family),
      unconfirmedFonts: unconfirmedFonts.map((f) => f.family),
      unreferencedAssets: unreferencedAssets.length,
      packageIcons: packageIcons.map((g) => ({ id: g.id, count: g.icons.length })),
      svgFileGroups: svgFileGroups.map((g) => ({ id: g.id, count: g.icons.length })),
      inlineAutoExtracted: autoInline.extracted.length,
      inlineHandListed: handListedInline.length,
      inlineSkippedDynamic: autoInline.skippedDynamic,
      handListedIssues,
      unlistedInlineFiles,
      missingFiles,
      unknownContentKeys,
      unverifiedIcons,
      fontSizeMismatches,
      measuredTargets: Object.values(measurements).filter((m) => m.found).length,
      measuredTotal: Object.keys(measurements).length,
      contrastFailuresLight: contrastResults.filter((r) => r.lightFail).length,
      contrastFailuresDark: contrastResults.filter((r) => r.darkFail).length,
      contrastUnknown: contrastResults.filter((r) => r.unknown).map((r) => r.label),
    },
  };
}

export async function verifySpecimen(repoRoot, options = {}) {
  const configPath = path.resolve(repoRoot, options.configPath || 'docs/design/specimen.config.json');
  const config = readJson(configPath);
  const staleIssues = [];
  if (needsBuiltApp(repoRoot, config, options)) {
    const freshness = checkBuiltAppFreshness(repoRoot, config);
    if (!freshness.fresh) staleIssues.push(freshness.reason);
  }

  const result = await buildSpecimen(repoRoot, options);
  const extraIssues = [
    ...staleIssues,
    ...result.stats.missingFiles.map((f) => `Configured file not found: ${f}`),
    ...result.stats.handListedIssues,
    ...result.stats.unlistedInlineFiles.map((f) => `Unlisted inline SVG component found in source: ${f}`),
  ];

  if (!fs.existsSync(result.outputPath)) {
    return {
      ok: false,
      outputPath: result.outputPath,
      diff: [`Generated file does not exist: ${result.outputPath}`, ...extraIssues].join('\n'),
      stats: result.stats,
    };
  }
  const existing = fs.readFileSync(result.outputPath, 'utf8');
  if (existing === result.html && extraIssues.length === 0) {
    return { ok: true, outputPath: result.outputPath, diff: '', stats: result.stats };
  }
  const parts = [];
  if (existing !== result.html) parts.push(diffLines(result.html, existing));
  for (const issue of extraIssues) parts.push(`- ${issue}`);
  return {
    ok: false,
    outputPath: result.outputPath,
    diff: parts.join('\n'),
    stats: result.stats,
  };
}
