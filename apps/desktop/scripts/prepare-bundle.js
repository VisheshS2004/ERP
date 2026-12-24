const fs = require('fs');
const path = require('path');

const desktopDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(desktopDir, '../..');
const serverDir = path.resolve(rootDir, 'apps/server');
const webOutDir = path.resolve(rootDir, 'apps/web/out');
const bundleDir = path.resolve(desktopDir, 'bundle');
const bundleServerDir = path.join(bundleDir, 'server');
const bundleWebDir = path.join(bundleDir, 'web');

if (!fs.existsSync(webOutDir)) {
  throw new Error(`Missing web static export at ${webOutDir}. Run "npm run build --workspace=@erp/web" first.`);
}

const serverDistDir = path.join(serverDir, 'dist');
if (!fs.existsSync(serverDistDir)) {
  throw new Error(`Missing server build at ${serverDistDir}. Run "npm run build --workspace=@erp/server" first.`);
}

fs.rmSync(bundleDir, { recursive: true, force: true });
fs.mkdirSync(bundleServerDir, { recursive: true });
fs.mkdirSync(bundleWebDir, { recursive: true });

// 1. Copy static web export
console.log('[Bundle] Copying web static export...');
fs.cpSync(webOutDir, bundleWebDir, { recursive: true });

// 2. Copy compiled server and .env
console.log('[Bundle] Copying compiled server...');
fs.cpSync(serverDistDir, path.join(bundleServerDir, 'dist'), { recursive: true });

const serverEnv = path.join(serverDir, '.env');
if (fs.existsSync(serverEnv)) {
  fs.copyFileSync(serverEnv, path.join(bundleServerDir, '.env'));
  console.log('[Bundle] Included apps/server/.env');
} else {
  console.warn('[Bundle] Warning: apps/server/.env not found; packaged app will use default config.');
}

const serverPkgPath = path.join(serverDir, 'package.json');
fs.copyFileSync(serverPkgPath, path.join(bundleServerDir, 'package.json'));

// 3. Copy runtime production node_modules required by @erp/server (including nested deps)
const serverPkg = JSON.parse(fs.readFileSync(serverPkgPath, 'utf8'));
const bundleNodeModules = path.join(bundleServerDir, 'node_modules');
fs.mkdirSync(bundleNodeModules, { recursive: true });

const searchRoots = [
  path.join(serverDir, 'node_modules'),
  path.join(rootDir, 'node_modules'),
];

function findPackageDir(pkgName, parentSrcDir) {
  const candidates = [];
  if (parentSrcDir) {
    candidates.push(path.join(parentSrcDir, 'node_modules', pkgName));
  }
  for (const root of searchRoots) {
    candidates.push(path.join(root, pkgName));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
  }
  return null;
}

const visited = new Set();
const queue = Object.keys(serverPkg.dependencies || {}).map((pkgName) => ({
  pkgName,
  parentSrcDir: null,
  isNested: false,
}));

while (queue.length > 0) {
  const { pkgName, parentSrcDir, isNested } = queue.shift();
  const visitKey = isNested && parentSrcDir ? `${parentSrcDir}::${pkgName}` : pkgName;
  if (!pkgName || visited.has(visitKey)) continue;
  visited.add(visitKey);

  const srcPkgDir = findPackageDir(pkgName, parentSrcDir);
  if (!srcPkgDir) {
    console.warn(`[Bundle] Warning: runtime dependency "${pkgName}" not found in node_modules.`);
    continue;
  }

  // Place nested deps inside parent's bundle node_modules if resolved from parent's node_modules
  const resolvedFromParent = parentSrcDir && srcPkgDir.startsWith(path.join(parentSrcDir, 'node_modules'));
  let destPkgDir;
  if (resolvedFromParent) {
    const parentRel = path.relative(rootDir, parentSrcDir);
    // Keep simple: copy nested package into its parent package inside bundle if needed, or root if missing
    const rootDest = path.join(bundleNodeModules, pkgName);
    destPkgDir = fs.existsSync(rootDest)
      ? path.join(bundleNodeModules, parentRel.split('node_modules' + path.sep).pop(), 'node_modules', pkgName)
      : rootDest;
  } else {
    destPkgDir = path.join(bundleNodeModules, pkgName);
  }

  if (!fs.existsSync(destPkgDir)) {
    fs.mkdirSync(path.dirname(destPkgDir), { recursive: true });
    fs.cpSync(srcPkgDir, destPkgDir, { recursive: true, dereference: true });
  }

  const pkgJson = JSON.parse(fs.readFileSync(path.join(srcPkgDir, 'package.json'), 'utf8'));
  const subDeps = {
    ...(pkgJson.dependencies || {}),
    ...(pkgJson.optionalDependencies || {}),
  };
  for (const dep of Object.keys(subDeps)) {
    queue.push({ pkgName: dep, parentSrcDir: srcPkgDir, isNested: true });
  }
}

console.log(`[Bundle] Copied ${visited.size} runtime packages for @erp/server.`);
