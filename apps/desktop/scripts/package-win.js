const packager = require('@electron/packager');
const fs = require('fs');
const path = require('path');

(async () => {
  const desktopDir = path.resolve(__dirname, '..');
  const rootDir = path.resolve(desktopDir, '../..');
  const appName = 'Enterprise ERP Suite';
  let outDir = path.join(desktopDir, 'dist-installer');
  const defaultTarget = path.join(outDir, `${appName}-win32-x64`);

  if (fs.existsSync(defaultTarget)) {
    try {
      fs.rmSync(defaultTarget, { recursive: true, force: true });
    } catch (err) {
      if (err && (err.code === 'EBUSY' || err.code === 'EPERM')) {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        outDir = path.join(desktopDir, 'dist-installer', `release-${stamp}`);
        console.warn(`[Package] Existing folder is locked (${err.code}); packaging into ${outDir}`);
      } else {
        throw err;
      }
    }
  }

  const electronDist = path.join(rootDir, 'node_modules', 'electron', 'dist');
  const electronVersion = require(path.join(rootDir, 'node_modules', 'electron', 'package.json')).version;

  const appPaths = await packager({
    dir: desktopDir,
    out: outDir,
    name: appName,
    platform: 'win32',
    arch: 'x64',
    electronVersion,
    electronDist,
    overwrite: true,
    asar: false,
    extraResource: [
      path.join(desktopDir, 'bundle', 'server'),
      path.join(desktopDir, 'bundle', 'web'),
    ],
    ignore: [
      /^\/src($|\/)/,
      /^\/scripts($|\/)/,
      /^\/bundle($|\/)/,
      /^\/dist-installer($|\/)/,
      /^\/tsconfig\.json$/,
    ],
  });

  console.log('[Package] Built standalone Windows app at:', appPaths[0]);
})();
