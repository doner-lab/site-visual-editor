// site-visual-editor v1.0.0 — CommonJS
// Generated: 2026-12-18T03:09:54Z
"use strict";

// 直接 require 源文件（让消费者能拿到原始 UMD factory 导出）
var coreMod = require("../src/core.js");
var editorMod = require("../src/editor.js");
var ghMod = require("../src/github-publish.js");

var SiteVisualEditor = {
  version: "1.0.0",
  applyDecorations: coreMod.applyDecorations,
  snapshotFromDOM: coreMod.snapshotFromDOM,
  Editor: editorMod.Editor,
  createGithubPublisher: ghMod.createGithubPublisher,
  GithubApi: ghMod.GithubApi,
  start: function(opts){
    if(typeof window === "undefined") return null;
    if(coreMod.applyDecorations && opts && opts.fields){
      coreMod.applyDecorations({ fields: opts.fields, storageKey: opts.storageKey, theme: opts.theme });
    }
    if(editorMod.Editor && opts && opts.fields){
      var pubFn = null;
      if(ghMod.createGithubPublisher && opts.github && opts.github.token){
        var pub = ghMod.createGithubPublisher(opts.github, opts.github.publishOpts);
        pubFn = function(data){
          var ed = new editorMod.Editor(opts);
          return pub.publishBundle(ed.generateBundle());
        };
      }
      var ed = new editorMod.Editor(opts);
      if(pubFn) ed.onPublish = pubFn;
      return ed.init();
    }
    return null;
  }
};

module.exports = SiteVisualEditor;