import fs from 'node:fs';
import path from 'node:path';
import { extractTokens, listSourceFiles, parseCssRules, stripComments, stripCssComments } from './css-extract.mjs';
import { extractPackageIconImports } from './icons-extract.mjs';

// Reads the target project and works out its config and content files. Nothing is written
// here, and no project code is imported or run.

export const DESIGN_DIR = 'docs/design';
export const CONFIG_PATH = `${DESIGN_DIR}/specimen.config.json`;
export const CONTENT_PATH = `${DESIGN_DIR}/specimen-content.json`;
const DEFAULT_OUTPUT = 'docs/design-specimen.generated.html';

const OTHER_CODE_DIRS = ['app', 'components', 'lib', 'pages'];
const TEST_DIR_PATTERN = '(^|/)(__mocks__|__tests__|test|tests)(/|$)';
const SVG_DIRS = [
  { id: 'assets-icons', dir: 'src/assets/icons' },
  { id: 'icons', dir: 'src/icons' },
];
const ICON_PACKAGES = {
  'lucide-react': 'lucide',
  '@phosphor-icons/react': 'phosphor',
  '@radix-ui/react-icons': 'radix',
  '@tabler/icons-react': 'tabler',
};
// Packages whose icons are imported from a subpath, with the prefix of each library id.
const ICON_SUBPATH_PACKAGES = { 'react-icons': 'react-icons', '@heroicons/react': 'heroicons' };
const CONTRAST_TOKENS = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['primary-foreground', 'primary'],
  ['muted-foreground', 'background'],
];
// The colours of the page around the samples, with the tokens to take each one from.
const CHROME_TOKENS = {
  canvas: ['background'],
  surface: ['card', 'background'],
  raised: ['muted', 'background'],
  text: ['foreground'],
  muted: ['muted-foreground', 'foreground'],
  border: ['border', 'foreground'],
  accent: ['primary', 'foreground'],
  heading: ['foreground'],
  hover: ['accent', 'background'],
  'soft-accent': ['accent', 'background'],
  'warning-bg': ['muted', 'background'],
  'warning-text': ['foreground'],
  'danger-bg': ['card', 'background'],
  'danger-border': ['destructive', 'foreground'],
  danger: ['destructive', 'foreground'],
  focus: ['ring', 'foreground'],
};
// Bare channels such as "0 0% 100%" are not a colour until the app wraps them.
const COLOUR_VALUE = /^(#|(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(|var\(|(black|white)\b)/i;
const SAMPLE_ROWS = [
  ['body', 'Body text', '<p>The quick brown fox jumps over the lazy dog. 0123456789</p>'],
  ['h1', 'Heading 1', '<h1>Page heading</h1>'],
  ['h2', 'Heading 2', '<h2>Section heading</h2>'],
  ['button', 'Button', '<button type="button">Button</button>'],
  ['input', 'Text input', '<input type="text" placeholder="Text input" aria-label="Sample text input">'],
  ['a', 'Link', '<a href="#typography">A text link</a>'],
];

const toPosix = (value) => value.replace(/\\/g, '/');

/** Whether anything is at `absPath`, including a link that leads nowhere. */
export function pathExists(absPath) {
  try {
    fs.lstatSync(absPath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

function isDirectory(absPath) {
  return fs.existsSync(absPath) && fs.statSync(absPath).isDirectory();
}

/**
 * Where `target` really is relative to the project, following the links of its existing
 * part, or null when that is not inside the project.
 */
function pathInside(repoRoot, target) {
  let existing = target;
  const rest = [];
  while (!pathExists(existing) && path.dirname(existing) !== existing) {
    rest.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  let real;
  try {
    real = path.join(fs.realpathSync(existing), ...rest);
  } catch {
    // A link that leads nowhere, or a drive that does not exist.
    return null;
  }
  const rel = path.relative(fs.realpathSync(repoRoot), real);
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return null;
  return toPosix(rel);
}

/** The path to store for a target inside the project: as written, unless only its real path is inside. */
function storedPath(repoRoot, target) {
  const real = pathInside(repoRoot, target);
  if (real === null) return null;
  const rel = path.relative(repoRoot, target);
  return path.isAbsolute(rel) || rel.split(path.sep)[0] === '..' ? real : toPosix(rel);
}

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function readTitle(repoRoot) {
  const indexHtml = path.join(repoRoot, 'index.html');
  if (!fs.existsSync(indexHtml)) return '';
  const html = fs.readFileSync(indexHtml, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return match ? decodeEntities(match[1].replace(/\s+/g, ' ').trim()) : '';
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
}

function findTokenFile(cssFiles) {
  const rank = (file) => {
    const index = ['index.css', 'globals.css'].indexOf(path.posix.basename(file.relPath));
    return index < 0 ? 2 : index;
  };
  const counted = cssFiles.map((file) => {
    const names = new Set();
    for (const rule of parseCssRules([fs.readFileSync(file.absPath, 'utf8')])) {
      if (!rule.selectorList.includes(':root')) continue;
      for (const prop of Object.keys(rule.decls)) if (prop.startsWith('--')) names.add(prop);
    }
    return { file, count: names.size };
  });
  // The files arrive in path order, which the stable sort keeps for the remaining ties.
  counted.sort((a, b) => b.count - a.count || rank(a.file) - rank(b.file));
  return counted[0];
}

/** The theme and token selectors of the token file; `found` is false for the defaults. */
function detectTheme(css) {
  const selectors = (stripCssComments(css).match(/[^{};]+(?=\{)/g) || [])
    .flatMap((prelude) => prelude.split(','))
    .map((selector) => selector.trim());
  const isAttribute = selectors.some((s) => /\[data-theme=(["'])dark\1\]/.test(s));
  const isClass = selectors.some((s) => /(?<!\\)\.dark(?![\w\\-])/.test(s.replace(/"[^"]*"|'[^']*'/g, '')));
  const unique = (re) => Array.from(new Set(selectors.filter((s) => re.test(s))));
  const dark = unique(/^(?::root|html|body)?(?:\.dark|\[data-theme=(["'])dark\1\])$/);
  const light = isAttribute ? unique(/^(?::root|html|body)?\[data-theme=(["'])light\1\]$/) : [];
  const oneOrMany = (list) => (list.length === 1 ? list[0] : list);
  return {
    found: isAttribute || isClass,
    theme: isAttribute
      ? { mode: 'attribute', attribute: 'data-theme', lightValue: 'light', darkValue: 'dark' }
      : { mode: 'class', className: 'dark' },
    lightSelector: oneOrMany([':root', ...light]),
    darkSelector: dark.length ? oneOrMany(dark) : (isAttribute ? '[data-theme="dark"]' : '.dark'),
  };
}

function readViteOutDir(repoRoot) {
  for (const ext of ['js', 'mjs', 'ts', 'cjs', 'mts', 'cts']) {
    const file = path.join(repoRoot, `vite.config.${ext}`);
    if (!fs.existsSync(file)) continue;
    const code = stripComments(fs.readFileSync(file, 'utf8'), file);
    const match = /\boutDir\s*:\s*(['"`])([^'"`$\r\n]+)\1(?=\s*(?:[,}\r\n]|$))/.exec(code);
    if (match) return match[2];
  }
  return null;
}

function detectBuiltDir(repoRoot, has, notes) {
  let fallback = 'dist';
  if (has('react-scripts')) fallback = 'build';
  else if (has('next')) fallback = 'out';
  else if (has('electron-vite')) fallback = 'out/renderer';

  const outDir = readViteOutDir(repoRoot);
  const stored = outDir === null ? null : storedPath(repoRoot, path.resolve(repoRoot, outDir));
  if (outDir !== null && stored === null) {
    notes.push(`The Vite outDir "${outDir}" is outside the project and was ignored.`);
  }
  const builtDir = stored ?? fallback;
  if (!fs.existsSync(path.join(repoRoot, builtDir, 'index.html'))) {
    notes.push(`${builtDir} has no index.html. Build the app first, or set "builtAppDir" in the config.`);
  }
  return builtDir;
}

function detectIconLibraries(codeFiles, has) {
  const candidates = Object.entries(ICON_PACKAGES)
    .filter(([name]) => has(name))
    .map(([packageName, id]) => ({ id, packageName }));
  const subpathNames = Object.keys(ICON_SUBPATH_PACKAGES).filter(has);
  if (subpathNames.length > 0) {
    const subpaths = new Set();
    const importRe = new RegExp(`from\\s+['"]((?:${subpathNames.join('|')})/[^'"]+)['"]`, 'g');
    for (const file of codeFiles) {
      const code = stripComments(fs.readFileSync(file.absPath, 'utf8'), file.relPath);
      for (const match of code.matchAll(importRe)) subpaths.add(match[1]);
    }
    for (const packageName of subpaths) {
      const base = subpathNames.find((name) => packageName.startsWith(`${name}/`));
      const id = `${ICON_SUBPATH_PACKAGES[base]}-${slugify(packageName.slice(base.length))}`;
      candidates.push({ id, packageName });
    }
  }
  return candidates
    .filter((lib) => extractPackageIconImports(codeFiles, lib.packageName).length > 0)
    .sort((a, b) => a.packageName.localeCompare(b.packageName));
}

function readPackageJson(repoRoot) {
  const file = path.join(repoRoot, 'package.json');
  if (!fs.existsSync(file)) throw new Error(`No package.json in ${repoRoot}.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Refuse a project that cannot be set up, then detect its config. Returns the `config`,
 * the `title` and `measure` flag for the content file, the `detected` values and `notes`.
 */
export function inspectProject(repoRoot, { output } = {}) {
  const pkg = readPackageJson(repoRoot);
  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  const has = (name) => Object.hasOwn(deps, name);
  if (!has('react')) throw new Error('react is in neither "dependencies" nor "devDependencies" of package.json.');

  const codeDirs = isDirectory(path.join(repoRoot, 'src'))
    ? ['src']
    : OTHER_CODE_DIRS.filter((dir) => isDirectory(path.join(repoRoot, dir)));
  if (codeDirs.length === 0) throw new Error('No code folder found (src, app, pages, components or lib).');

  const docsDir = path.join(repoRoot, 'docs');
  if (pathExists(docsDir) && (!isDirectory(docsDir) || pathInside(repoRoot, docsDir) === null)) {
    throw new Error('"docs" exists and is not a folder inside the project.');
  }
  const designDir = path.join(repoRoot, DESIGN_DIR);
  if (pathExists(designDir) && !fs.lstatSync(designDir).isDirectory()) {
    throw new Error(`"${DESIGN_DIR}" exists and is not a real folder.`);
  }
  if (pathInside(repoRoot, designDir) === null) {
    throw new Error(`"${DESIGN_DIR}" is not inside the project.`);
  }

  const outputPath = storedPath(repoRoot, path.resolve(repoRoot, output ?? DEFAULT_OUTPUT));
  if (outputPath === null) {
    throw new Error(output === undefined
      ? `${DEFAULT_OUTPUT} is not inside the project; give --output a file inside the project.`
      : `--output must be a file inside the project: ${output}`);
  }

  const notes = [];
  const pageTitle = readTitle(repoRoot);
  const title = pageTitle || pkg.name || 'App';
  if (!pageTitle) notes.push(`No <title> in index.html; the title is "${title}".`);

  const excludePatterns = [TEST_DIR_PATTERN];
  const list = (extensions) => listSourceFiles(repoRoot, codeDirs, excludePatterns, extensions);
  const cssFiles = list(['.css']);
  const codeFiles = list(['.ts', '.tsx', '.js', '.jsx']);

  const tokenFile = cssFiles.length ? findTokenFile(cssFiles) : null;
  if (!tokenFile) notes.push('No CSS files found in the code folders.');
  else if (tokenFile.count === 0) notes.push('No custom properties found in :root.');
  const tokenCss = tokenFile ? fs.readFileSync(tokenFile.file.absPath, 'utf8') : '';
  const { found: themeFound, theme, lightSelector, darkSelector } = detectTheme(tokenCss);
  if (!themeFound) notes.push('No dark theme selector found; assuming the "dark" class.');

  const tokens = extractTokens(tokenCss, '--', { lightSelector, darkSelector });
  const tokenNames = new Set(tokens.map((t) => t.name));
  const contrastPairs = CONTRAST_TOKENS
    .filter(([fg, bg]) => tokenNames.has(`--${fg}`) && tokenNames.has(`--${bg}`))
    .map(([fg, bg]) => ({
      label: `${fg} on ${bg}`,
      kind: 'normal',
      lightFg: `var(--${fg})`,
      lightBg: `var(--${bg})`,
      darkFg: `var(--${fg})`,
      darkBg: `var(--${bg})`,
    }));

  // The app's own styles theme the page body, so the page around the samples must follow.
  const isColour = (name) => tokens.some((t) => t.name === `--${name}` && COLOUR_VALUE.test(t.light));
  const specimenThemeMap = isColour('background') && isColour('foreground')
    ? Object.fromEntries(Object.entries(CHROME_TOKENS)
      .map(([key, names]) => [`--spec-${key}`, `var(--${names.find(isColour)})`]))
    : null;

  const tailwind = has('tailwindcss');
  const ignoredUndefinedVarPrefixes = [];
  if (Object.keys(deps).some((name) => name === 'radix-ui' || name.startsWith('@radix-ui/'))) {
    ignoredUndefinedVarPrefixes.push('--radix-');
  }
  if (tailwind) ignoredUndefinedVarPrefixes.push('--tw-');

  const builtAppDir = detectBuiltDir(repoRoot, has, notes);

  const measure = has('playwright');
  if (!measure) {
    notes.push('playwright is not listed, so nothing is measured. To measure, add it (npm install -D playwright), '
      + 'then add "measure": { "targets": [{ "id": "body", "selector": "body" }] } to the config '
      + 'and "measureId": "body" to a typography row.');
  }

  const libraries = detectIconLibraries(codeFiles, has);
  const svgDirectories = SVG_DIRS.filter(({ dir }) => isDirectory(path.join(repoRoot, dir))
    && fs.readdirSync(path.join(repoRoot, dir)).some((file) => file.endsWith('.svg')));
  const inlineAutoExtractFiles = codeFiles
    .filter((f) => /\.(tsx|jsx)$/.test(f.relPath) && /<svg\b/.test(fs.readFileSync(f.absPath, 'utf8')))
    .map((f) => f.relPath);

  const brand = { title };
  const favicon = path.join(repoRoot, 'public/favicon.svg');
  if (fs.existsSync(favicon)) {
    brand.logo = toPosix(path.relative(path.dirname(path.resolve(repoRoot, outputPath)), favicon));
    brand.favicon = brand.logo;
  }

  const targets = SAMPLE_ROWS.map(([id]) => ({ id, selector: id, ...(id === 'body' ? {} : { optional: true }) }));
  const config = {
    output: outputPath,
    storagePrefix: `${slugify(title)}-design-specimen`,
    brand,
    ...(specimenThemeMap ? { specimenThemeMap } : {}),
    theme,
    builtAppDir,
    sources: {
      rootDir: codeDirs[0],
      codeDirs,
      cssFiles: cssFiles.map((f) => f.relPath),
      excludePatterns,
      inlineSvgDirs: codeDirs,
      ...(tailwind ? { tailwindWeightClasses: true } : {}),
    },
    css: {
      ...(tokenFile ? { tokenFile: tokenFile.file.relPath } : {}),
      lightSelector,
      darkSelector,
      ignoredUndefinedVarPrefixes,
      specimenLinks: [],
    },
    colours: { contrastPairs },
    icons: { libraries, svgDirectories, inlineAutoExtractFiles },
    ...(measure ? { measure: { scenarios: [{ id: 'default', route: '/', targets }] } } : {}),
  };

  const listed = (values) => values.join(', ') || 'none';
  const detected = [
    ['Title', title],
    ['Code folders', listed(codeDirs)],
    ['CSS files', listed(config.sources.cssFiles)],
    ['Token file', tokenFile ? tokenFile.file.relPath : 'none'],
    ['Theme', theme.mode === 'attribute' ? `${theme.attribute} attribute` : `.${theme.className} class`],
    ['Tailwind', tailwind ? 'yes' : 'no'],
    ['Built app folder', builtAppDir],
    ['Icon packages', listed(libraries.map((lib) => lib.packageName))],
    ['SVG folders', listed(svgDirectories.map((d) => d.dir))],
    ['Files with inline SVGs', listed(inlineAutoExtractFiles)],
    ['Contrast pairs', listed(contrastPairs.map((p) => p.label))],
    ['Measurement', measure ? 'yes' : 'no'],
    ['Page', outputPath],
  ];

  return { config, title, measure, detected, notes };
}

/** The local date as YYYY-MM-DD. */
function localDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function buildContent({ title, measure, withRows, tailwind = false, today = new Date() }) {
  const rows = withRows
    ? SAMPLE_ROWS.map(([id, role, sampleHtml]) => ({
      role,
      ...(measure ? { measureId: id } : {}),
      // Tailwind's preflight makes a bare heading look like body text.
      ...(measure && tailwind && (id === 'h1' || id === 'h2') ? { sampleFromMeasured: true } : {}),
      sampleHtml,
    }))
    : [];
  return {
    title,
    lead: 'Colours, typography and icons as the source defines them.',
    checkedDate: localDate(today),
    checkedNote: 'Run <code>design-audit verify</code> to check this page against the source.',
    nav: [
      { href: '#typography', label: 'Typography' },
      { href: '#colours', label: 'Colours' },
      { href: '#icons', label: 'Icons' },
    ],
    findings: [
      {
        group: 'Broken',
        items: [
          {
            when: 'counts.contrastFailuresLight > 0',
            href: '#sec-colours-contrast',
            title: 'Light theme contrast failures: {{counts.contrastFailuresLight}}',
            detail: 'These colour pairs are below WCAG AA.',
          },
          {
            when: 'counts.contrastFailuresDark > 0',
            href: '#sec-colours-contrast',
            title: 'Dark theme contrast failures: {{counts.contrastFailuresDark}}',
            detail: 'These colour pairs are below WCAG AA.',
          },
          {
            when: 'counts.undefinedVars > 0',
            href: '#sec-colours-hardcoded',
            title: 'Undefined CSS variables: {{counts.undefinedVars}}',
            detail: '{{lists.undefinedVarNames}}',
          },
        ],
      },
      {
        group: 'Inconsistent',
        items: [
          {
            when: 'counts.cssLiterals > 0 || counts.tsHexes > 0',
            href: '#sec-colours-hardcoded',
            title: 'Hard-coded colours',
            detail: '{{counts.cssLiterals}} in CSS and {{counts.tsHexes}} in code files.',
          },
        ],
      },
    ],
    decisions: { items: [] },
    typography: {
      heading: 'Typography',
      sections: [{ sectionId: 'sec-base', title: 'Base elements', rows }],
    },
    colours: { heading: 'Colours' },
    icons: { heading: 'Icons' },
  };
}
