import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const report = (file, message) => problems.push(`${relative(root, file)}: ${message}`);

const TYPES = ['app', 'shell', 'feature', 'shared', 'ui', 'util'];
const SCOPES = ['land', 'shared'];
const LIB_FOLDERS = ['modules', 'modals', 'services', 'types', 'data', 'pipes', 'providers', 'directives', 'routes', 'tokens', 'functions', 'classes'];

function walk(directory, files = []) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

function findProjects(directory, found = []) {
  if (existsSync(join(directory, 'project.json'))) {
    found.push(directory);
    return found;
  }
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory() && name !== 'node_modules') findProjects(path, found);
  }
  return found;
}

function expectedType(projectPath) {
  const parts = relative(root, projectPath).split(sep);
  if (parts[0] === 'apps') return 'app';
  if (parts[1] === 'land-engine') return 'util';
  if (parts.includes('features')) return 'feature';
  if (parts.at(-1) === 'shell') return 'shell';
  if (parts.includes('shared')) return 'shared';
  return null;
}

const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.base.json'), 'utf8'));
const aliasTargets = new Set(Object.values(tsconfig.compilerOptions.paths).map((paths) => join(root, paths[0])));
for (const [alias, paths] of Object.entries(tsconfig.compilerOptions.paths)) {
  if (!existsSync(join(root, paths[0]))) report(join(root, 'tsconfig.base.json'), `alias ${alias} points to a missing file`);
}

const projects = [...findProjects(join(root, 'apps')), ...findProjects(join(root, 'libs'))];
for (const project of projects) {
  const config = JSON.parse(readFileSync(join(project, 'project.json'), 'utf8'));
  const tags = config.tags ?? [];
  const types = tags.filter((tag) => tag.startsWith('type:')).map((tag) => tag.slice(5));
  const scopes = tags.filter((tag) => tag.startsWith('scope:')).map((tag) => tag.slice(6));
  if (types.length !== 1 || !TYPES.includes(types[0])) report(project, 'needs exactly one known type: tag');
  if (scopes.length !== 1 || !SCOPES.includes(scopes[0])) report(project, 'needs exactly one known scope: tag');
  const expected = expectedType(project);
  if (expected && types[0] !== expected) report(project, `type:${types[0]} does not match its folder (expected type:${expected})`);
  if (!existsSync(join(project, 'eslint.config.mjs'))) report(project, 'has no eslint.config.mjs');

  const isLibrary = config.projectType === 'library';
  if (isLibrary) {
    const barrel = join(project, 'src', 'index.ts');
    if (!existsSync(barrel)) report(project, 'has no src/index.ts barrel');
    else if (!aliasTargets.has(barrel)) report(project, 'barrel is not registered in tsconfig.base.json');
    const libDirectory = join(project, 'src', 'lib');
    if (existsSync(libDirectory)) {
      for (const name of readdirSync(libDirectory)) {
        if (statSync(join(libDirectory, name)).isDirectory() && !LIB_FOLDERS.includes(name)) report(join(libDirectory, name), 'folder is not one of the allowed layers');
      }
    }
  }

  for (const file of walk(join(project, 'src'))) {
    const name = file.split(sep).at(-1);
    const text = readFileSync(file, 'utf8');
    if (isLibrary && name === 'index.ts' && file !== join(project, 'src', 'index.ts')) report(file, 'only one barrel per library');
    if (/\.(ts|scss|html)$/.test(name)) {
      const lines = text.split('\n');
      lines.forEach((line, index) => {
        if (/^\s*\/\/(?!\/)/.test(line) || /^\s*\/\*(?!\*)/.test(line) || /<!--/.test(line)) report(file, `line ${index + 1}: no comments (JSDoc only)`);
      });
    }
    if (!name.endsWith('.ts')) continue;
    if (/@(Input|Output|HostBinding|HostListener)\(/.test(text)) report(file, 'use signal inputs/outputs and host metadata, not decorators');
    if (name.endsWith('.component.ts')) {
      const base = file.slice(0, -3);
      if (!existsSync(`${base}.html`)) report(file, 'component needs a .html template');
      if (!existsSync(`${base}.scss`)) report(file, 'component needs a .scss file');
      if (!/templateUrl:/.test(text) || !/styleUrl:/.test(text)) report(file, 'component must use templateUrl and styleUrl');
      if (!/ChangeDetectionStrategy\.OnPush/.test(text)) report(file, 'component must be OnPush');
    }
    if (/@(Component|Injectable|Directive|Pipe)\(/.test(text) && /constructor\([^)]*(private|protected|public|readonly)\s/.test(text)) report(file, 'inject() in fields, never constructor injection');
    if (relative(root, file).startsWith(`libs${sep}land-pages`) && /providedIn:\s*'root'/.test(text)) report(file, 'page services are provided by components, not root');
    const inTypes = file.includes(`${sep}types${sep}`);
    if (inTypes && !name.endsWith('.interface.ts')) report(file, 'files in types/ end with .interface.ts');
    if (!inTypes && name !== 'index.ts' && /^export (interface|type) /m.test(text)) report(file, 'types and interfaces live only in types/');
    const inData = file.includes(`${sep}data${sep}`);
    if (inData && !name.endsWith('.data.ts')) report(file, 'files in data/ end with .data.ts');
  }
}

if (problems.length) {
  console.error(`Structure check failed (${problems.length}):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`Structure check passed: ${projects.length} projects.`);
