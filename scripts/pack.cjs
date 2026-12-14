// NEXUS paketleme (NEX-004 / NEX-015): derler, kaynağı DEĞİL yalnız paket kopyasını karartır, NSIS ve/veya MSIX üretir.
//
//   node scripts/pack.cjs            -> NSIS kurulum + MSIX (Store) paketi
//   node scripts/pack.cjs nsis       -> yalnız NSIS
//   node scripts/pack.cjs appx       -> yalnız MSIX
//   node scripts/pack.cjs dir        -> yalnız klasör (release/win-unpacked; hızlı deneme)
//   --no-obfuscate                   -> karartmasız (hata ayıklama için)
//
// Akış: build/license_en.txt (legal/) -> npm run build -> ../work/pack/app (proje çatısındaki work/; dist, electron, public, koffi)
//       -> javascript-obfuscator (electron/*.cjs, dist/assets/index-*.js) -> electron-builder (directories.app).
// Kimlik (Partner Center > Product identity) build/store-identity.json'dan okunur.
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const STAGE = path.join(ROOT, '..', 'work', 'pack', 'app'); // Nexus Projesi\work (26.11 klasör düzeni)
const args = process.argv.slice(2);
const obfuscate = !args.includes('--no-obfuscate');
const which = args.find((a) => !a.startsWith('--')) || 'all';

const log = (m) => console.log(`[pack] ${m}`);
const run = (cmd) => { log(cmd); execSync(cmd, { cwd: ROOT, stdio: 'inherit' }); };
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const cp = (from, to) => fs.cpSync(path.join(ROOT, from), path.join(STAGE, to || from), { recursive: true });

function obfuscateFile(file, target) {
  const JavaScriptObfuscator = require('javascript-obfuscator');
  const code = fs.readFileSync(file, 'utf8');
  const res = JavaScriptObfuscator.obfuscate(code, {
    target,                              // 'node' (ana süreç) | 'browser' (arayüz)
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,                // require/exports/window adları korunur
    renameProperties: false,             // IPC kanal adları, koffi yapı alanları korunur
    transformObjectKeys: false,
    stringArray: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.75,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    splitStrings: false,
    controlFlowFlattening: false,        // arayüz hızını ve sensör döngülerini yavaşlatmasın
    deadCodeInjection: false,
    selfDefending: false,                // CSP ve Store sertifikasyonu için eval/kendini koruma yok
    debugProtection: false,
    disableConsoleOutput: false,
    sourceMap: false,
    unicodeEscapeSequence: false
  });
  fs.writeFileSync(file, res.getObfuscatedCode());
  log(`karartıldı: ${path.relative(STAGE, file)}`);
}

function stage() {
  rm(STAGE);
  fs.mkdirSync(STAGE, { recursive: true });
  cp('dist'); cp('electron'); cp('public');
  for (const mod of ['koffi', '@koromix/koffi-win32-x64']) {
    const src = path.join(ROOT, 'node_modules', mod);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(STAGE, 'node_modules', mod), { recursive: true });
  }
  // koffi derleme/belge klasörleri pakete gerekmez. DİKKAT: koffi/src SİLİNMEZ — koffi 3.x index.cjs
  // çalışma anında ./src/koffi/index.cjs'i yükler; silindiğinde tüm paketli sürümlerde sensörler ölüydü (27.11.2026).
  rm(path.join(STAGE, 'node_modules', 'koffi', 'vendor'));
  rm(path.join(STAGE, 'node_modules', 'koffi', 'doc'));

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const appPkg = {
    name: pkg.name,
    productName: 'NEXUS',
    version: pkg.version,
    description: pkg.description,
    author: pkg.author,
    main: pkg.main,
    dependencies: { koffi: pkg.dependencies.koffi }
  };
  fs.writeFileSync(path.join(STAGE, 'package.json'), JSON.stringify(appPkg, null, 2));

  // Üretim CSP'si: geliştirme sunucusu adresleri çıkarılır
  const html = path.join(STAGE, 'dist', 'index.html');
  fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/\s*http:\/\/localhost:5190\s*ws:\/\/localhost:5190/, ''));

  if (obfuscate) {
    for (const f of fs.readdirSync(path.join(STAGE, 'electron'))) {
      if (f.endsWith('.cjs') || f.endsWith('.js')) obfuscateFile(path.join(STAGE, 'electron', f), f === 'trigger.js' ? 'browser' : 'node');
    }
    const assets = path.join(STAGE, 'dist', 'assets');
    for (const f of fs.readdirSync(assets)) {
      if (/^index-.*\.js$/.test(f)) obfuscateFile(path.join(assets, f), 'browser'); // vendor-* (React, ikonlar) açık kaynak, dokunulmaz
    }
  }
}

function builderConfig() {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'electron-builder.json'), 'utf8'));
  const idFile = path.join(ROOT, 'build', 'store-identity.json');
  const id = fs.existsSync(idFile) ? JSON.parse(fs.readFileSync(idFile, 'utf8')) : {};
  return {
    ...base,
    directories: { ...base.directories, app: STAGE, buildResources: 'build' },
    electronDist: path.join(ROOT, 'node_modules', 'electron', 'dist'),
    files: ['dist/**/*', 'electron/**/*', 'public/**/*', 'node_modules/**/*', 'package.json', '!**/*.map'],
    npmRebuild: false,
    nsis: { ...base.nsis, license: path.join(ROOT, 'build', 'license_en.txt') },
    appx: {
      ...base.appx,
      identityName: id.identityName,
      publisher: id.publisher,
      publisherDisplayName: id.publisherDisplayName,
      displayName: id.displayName,
      applicationId: 'NEXUS',
      customExtensionsPath: path.join(ROOT, 'build', 'appx-extensions.xml')
    }
  };
}

async function main() {
  run('python scripts/build_license.py');
  run('npm run build');
  stage();
  const targets = { all: ['nsis', 'appx'], nsis: ['nsis'], appx: ['appx'], dir: ['dir'] }[which];
  if (!targets) throw new Error(`Bilinmeyen hedef: ${which}`);
  const builder = require('electron-builder');
  const files = await builder.build({
    projectDir: ROOT,
    targets: builder.Platform.WINDOWS.createTarget(targets, builder.Arch.x64),
    config: builderConfig()
  });
  log('üretildi:\n' + files.map((f) => '  ' + path.relative(ROOT, f)).join('\n'));

  // Zorunlu paket doğrulaması (27.11.2026): paket ilk açılış gibi açılır, arayüz çizilmezse paketleme BAŞARISIZ.
  const toVerify = [path.join(ROOT, 'release', 'win-unpacked', 'NEXUS.exe'), ...files.filter((f) => /\.appx$/i.test(f))]
    .filter((f) => fs.existsSync(f));
  const ok = await require('./verify-pack.cjs').verify(toVerify);
  if (!ok) throw new Error('PAKET DOĞRULAMASI KALDI — bu paket gönderilmez. Ayrıntı: ../work/pack/dogrulama/');
  log('paket doğrulaması geçti (ekran görüntüleri ../work/pack/dogrulama/)');
}

main().catch((e) => { console.error(e); process.exit(1); });
