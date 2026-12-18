#!/usr/bin/env node
/**
 * site-visual-editor 构建脚本
 * 零依赖 — 用 Node.js 12+ 内置 fs + 简单正则
 * 
 * 用法：
 *   node build.js           # 生成 dist/site-visual-editor.js (UMD)
 *   node build.js --min     # 同时生成压缩版
 *   node build.js --all     # 生成全部（UMD + Min + CJS）
 */

const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const DIST = path.join(__dirname, 'dist');

// 读取 package.json
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
const VERSION = pkg.version;

// 按顺序合并（core → editor → github-publish → index 各自带 UMD wrapper）
function read(name){
  return fs.readFileSync(path.join(SRC, name), 'utf8');
}

function buildUMD(minify=false){
  // 用 index.js 的 UMD 入口 + 内联依赖
  const core = read('core.js');
  const editor = read('editor.js');
  const ghPub = read('github-publish.js');
  const index = read('index.js');

  // 组合：先放三个模块的 UMD factory，然后放 index.js
  let out = [
    '/* site-visual-editor v' + VERSION + ' — UMD bundle */',
    '// Generated: ' + new Date().toISOString(),
    '(function(global, factory){',
    '  "use strict";',
    '  if(typeof module === "object" && module.exports){ module.exports = factory(require("./core"), require("./editor"), require("./github-publish")); }',
    '  else if(typeof define === "function" && define.amd){ define(["./core","./editor","./github-publish"], factory); }',
    '  else { global.SiteVisualEditor = factory(global.SiteVisualEditor ? global.SiteVisualEditor.core : null, global.SiteVisualEditor ? global.SiteVisualEditor.editor : null, global.SiteVisualEditor ? global.SiteVisualEditor.githubPublish : null); }',
    '})(typeof self !== "undefined" ? self : this, function(coreMod, editorMod, ghMod){',
    '',
    '  // ========== 内联 src/core.js ==========',
    core.replace(/^(\(function\(global, factory\)\{[\s\S]*?\}\)\([\s\S]*?function\(\);?\s*$)/m, '$1'),
    '',
    '  // ========== 内联 src/editor.js ==========',
    editor,
    '',
    '  // ========== 内联 src/github-publish.js ==========',
    ghPub,
    '',
    '  // ========== 主入口 ==========',
    '  var SiteVisualEditor = {',
    '    version: "' + VERSION + '",',
    '    applyDecorations: (coreMod||{}).applyDecorations,',
    '    snapshotFromDOM: (coreMod||{}).snapshotFromDOM,',
    '    Editor: (editorMod||{}).Editor,',
    '    createGithubPublisher: (ghMod||{}).createGithubPublisher,',
    '    GithubApi: (ghMod||{}).GithubApi,',
    '    start: function(opts){',
    '      if(typeof window === "undefined") return null;',
    '      if((coreMod||{}).applyDecorations && opts && opts.fields){',
    '        coreMod.applyDecorations({ fields: opts.fields, storageKey: opts.storageKey, theme: opts.theme });',
    '      }',
    '      if((editorMod||{}).Editor && opts && opts.fields){',
    '        var pubFn = null;',
    '        if((ghMod||{}).createGithubPublisher && opts.github && opts.github.token){',
    '          var pub = ghMod.createGithubPublisher(opts.github, opts.github.publishOpts);',
    '          pubFn = function(data){',
    '            var ed = new editorMod.Editor(opts);',
    '            var bundle = ed.generateBundle();',
    '            return pub.publishBundle(bundle);',
    '          };',
    '        }',
    '        var ed = new editorMod.Editor(opts);',
    '        if(pubFn) ed.onPublish = pubFn;',
    '        return ed.init();',
    '      }',
    '      return null;',
    '    }',
    '  };',
    '',
    '  if(typeof window !== "undefined"){ window.SiteVisualEditor = SiteVisualEditor; }',
    '  return SiteVisualEditor;',
    '});',
    ''
  ].join('\n');

  if(minify){
    out = out
      .replace(/\/\*[\s\S]*?\*\//g, '')          // 移除 /* */ 注释
      .replace(/^\s*\/\/.*$/gm, '')              // 移除 // 注释
      .replace(/\n\s*\n+/g, '\n')                // 压缩空行
      .replace(/\s+/g, ' ')                      // 压缩空白（比较粗，但对可读性好）
      .replace(/\s*([{}();,])\s*/g, '$1')        // 移除标点周围空白
      .trim();
  }
  return out;
}

function buildCJS(){
  return [
    '// site-visual-editor v' + VERSION + ' — CommonJS bundle',
    '// Generated: ' + new Date().toISOString(),
    '"use strict";',
    'const coreMod = require("./core");',
    'const editorMod = require("./editor");',
    'const ghMod = require("./github-publish");',
    '',
    'const SiteVisualEditor = {',
    '  version: "' + VERSION + '",',
    '  applyDecorations: coreMod.applyDecorations,',
    '  snapshotFromDOM: coreMod.snapshotFromDOM,',
    '  Editor: editorMod.Editor,',
    '  createGithubPublisher: ghMod.createGithubPublisher,',
    '  GithubApi: ghMod.GithubApi,',
    '  start: function(opts){',
    '    if(typeof window === "undefined") return null;',
    '    if(coreMod.applyDecorations && opts && opts.fields){',
    '      coreMod.applyDecorations({ fields: opts.fields, storageKey: opts.storageKey, theme: opts.theme });',
    '    }',
    '    if(editorMod.Editor && opts && opts.fields){',
    '      var pubFn = null;',
    '      if(ghMod.createGithubPublisher && opts.github && opts.github.token){',
    '        var pub = ghMod.createGithubPublisher(opts.github, opts.github.publishOpts);',
    '        pubFn = function(data){',
    '          var ed = new editorMod.Editor(opts);',
    '          return pub.publishBundle(ed.generateBundle());',
    '        };',
    '      }',
    '      var ed = new editorMod.Editor(opts);',
    '      if(pubFn) ed.onPublish = pubFn;',
    '      return ed.init();',
    '    }',
    '    return null;',
    '  }',
    '};',
    '',
    'module.exports = SiteVisualEditor;',
    ''
  ].join('\n');
}

// 确保 dist/ 存在
if(!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });

const args = process.argv.slice(2);
const doMin = args.includes('--min');
const doAll = args.includes('--all');

const umd = buildUMD(false);
fs.writeFileSync(path.join(DIST, 'site-visual-editor.js'), umd);
console.log('✅ dist/site-visual-editor.js  (' + umd.length + ' bytes)');

if(doMin || doAll){
  const umdMin = buildUMD(true);
  fs.writeFileSync(path.join(DIST, 'site-visual-editor.min.js'), umdMin);
  console.log('✅ dist/site-visual-editor.min.js  (' + umdMin.length + ' bytes, ' + Math.round(umdMin.length*4/1000) + 'KB gzip 约 ' + Math.round(umdMin.length/4) + ' chars)');
}

if(doAll){
  // CJS 放在 dist 里但需要 src 文件（用户用 require 会直接找 src）
  // 这里复制一份 CJS wrapper 到 dist
  fs.writeFileSync(path.join(DIST, 'site-visual-editor.cjs'), buildCJS());
  console.log('✅ dist/site-visual-editor.cjs');
}

console.log('\n🎉 Build complete!  v' + VERSION);
