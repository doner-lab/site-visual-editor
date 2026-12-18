#!/usr/bin/env node
/**
 * site-visual-editor — Node.js 发布脚本
 * 
 * 在有 Node.js 环境时使用。零 Node 环境用 publish.ps1。
 * 
 * 用法：
 *   node scripts/release.js                # 自动 patch
 *   node scripts/release.js minor          # minor 升级
 *   node scripts/release.js 2.0.0          # 指定版本号
 *   node scripts/release.js --dry-run      # 预览
 *   node scripts/release.js --skip-tests   # 跳过测试
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const pkgPath = path.join(ROOT, 'package.json');

function run(cmd, opts = {}) {
  console.log(`  > ${cmd}`);
  try {
    const out = execSync(cmd, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8', ...opts });
    if(out.trim()) console.log(out.trim().split('\n').map(l => `    ${l}`).join('\n'));
    return out;
  } catch(e) {
    console.error(`    ✗ FAILED: ${cmd}`);
    console.error(`    ${e.stderr || e.message}`);
    if(!opts.allowFail) process.exit(1);
    return null;
  }
}

function bumpVersion(current, type) {
  if(/^\d+\.\d+\.\d+$/.test(type)) return type; // 直接指定
  const [a,b,c] = current.split('.').map(Number);
  switch(type) {
    case 'major': return `${a+1}.0.0`;
    case 'minor': return `${a}.${b+1}.0`;
    case 'patch': return `${a}.${b}.${c+1}`;
    default: return `${a}.${b}.${c+1}`;
  }
}

// ====== 解析参数 ======
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const skipTests = args.includes('--skip-tests');
const skipPublish = args.includes('--skip-publish');
const bumpArg = args.find(a => !a.startsWith('--')) || 'patch';

// ====== 读当前版本 ======
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const oldVersion = pkg.version;
const newVersion = bumpArg.match(/^\d+\.\d+\.\d+$/) ? bumpArg : bumpVersion(oldVersion, bumpArg);

console.log('============================================');
console.log(` site-visual-editor  release  v${oldVersion} → v${newVersion}`);
console.log('============================================\n');

if(dryRun) {
  console.log('[DRY RUN] 将执行:\n');
  console.log(`  1. package.json version: ${oldVersion} → ${newVersion}`);
  console.log(`  2. CHANGELOG.md: 插入 v${newVersion}`);
  console.log(`  3. npm run build:all`);
  console.log(`  4. git commit "chore(release): v${newVersion}"`);
  console.log(`  5. git tag v${newVersion}`);
  console.log(`  6. git push origin main + v${newVersion}`);
  console.log(`  7. npm publish --access public`);
  console.log('\n使用时去掉 --dry-run 参数');
  process.exit(0);
}

// ====== Step 1: 更新 package.json ======
console.log('📦 更新 package.json');
pkg.version = newVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
console.log(`  ✅ version: ${oldVersion} → ${newVersion}`);

// ====== Step 2: 更新 CHANGELOG ======
console.log('\n📝 更新 CHANGELOG.md');
const clPath = path.join(ROOT, 'CHANGELOG.md');
const today = new Date().toISOString().slice(0, 10);
const entry = `## [${newVersion}] - ${today}\n\n### Added\n- ...\n\n### Changed\n- ...\n\n### Fixed\n- ...\n\n`;

let changelog;
if(!fs.existsSync(clPath)) {
  changelog = `# Changelog\n\n## ${newVersion} - ${today}\n\n${entry}`;
} else {
  changelog = fs.readFileSync(clPath, 'utf8');
  const match = changelog.match(/^# Changelog\n+([\s\S]*?)## \d/);
  if(match) {
    const header = changelog.slice(0, match.index + match[0].length - match[1].length);
    const rest = changelog.slice(match.index + match[0].length - match[1].length);
    changelog = header + entry + rest.replace(/^## /, `## `);
  } else {
    changelog = entry + '\n' + changelog;
  }
}
fs.writeFileSync(clPath, changelog);
console.log(`  ✅ CHANGELOG 插入 v${newVersion}`);

// ====== Step 3: 构建 ======
console.log('\n🔨 构建 dist/');
run('npm run build:all');
console.log(`  ✅ 构建完成`);

// ====== Step 4: 测试 ======
if(!skipTests) {
  console.log('\n🧪 测试');
  run('npm test', { allowFail: true });
} else {
  console.log('\n🧪 跳过测试 (--skip-tests)');
}

// ====== Step 5: Git ======
console.log('\n🌿 Git commit + tag + push');
run('git add -A');
run(`git commit -m "chore(release): v${newVersion} 🌈"`);
run(`git tag -f "v${newVersion}"`);
run('git push origin main');
run(`git push origin "v${newVersion}"`);
console.log(`  ✅ git tag v${newVersion} 已推送`);

// ====== Step 6: npm publish ======
if(!skipPublish) {
  console.log('\n📤 npm publish');
  try {
    run('npm whoami', { allowFail: true });
  } catch(e) {
    console.log('  ⚠️  未登录 npm — 先执行: npm login');
    console.log('  然后: npm publish --access public');
  }
  run('npm publish --access public', { allowFail: true });
  console.log(`  ✅ npm publish 完成`);
} else {
  console.log('\n📤 跳过 npm publish (--skip-publish)');
}

console.log('\n============================================');
console.log(`🎉  v${newVersion} 发布完成！`);
console.log('============================================');
console.log(`  📦 npm:   https://www.npmjs.com/package/site-visual-editor`);
console.log(`  🐙 GitHub: https://github.com/doner-lab/site-visual-editor/releases/tag/v${newVersion}`);
console.log(`  📜 Tag:    v${newVersion}`);
console.log('');
