/* site-visual-editor v{{VERSION}} — UMD bundle
   Generated: {{DATE}}
   Source: src/core.js + src/editor.js + src/github-publish.js
*/
(function(global, factory){
  "use strict";
  if(typeof module === "object" && module.exports){
    module.exports = factory(null, null, null);
  } else if(typeof define === "function" && define.amd){
    define([], function(){ return factory(null, null, null); });
  } else {
    var prev = global.SiteVisualEditor;
    global.SiteVisualEditor = factory(prev && prev.core, prev && prev.editor, prev && prev.githubPublish);
  }
})(typeof self !== "undefined" ? self : this, function(coreIn, editorIn, ghIn){

// ========== src/core.js ==========
{{CORE_JS}}

// ========== src/editor.js ==========
{{EDITOR_JS}}

// ========== src/github-publish.js ==========
{{GHPUB_JS}}

// ========== MAIN ENTRY ==========
var _coreMod = (typeof SiteVisualEditor !== "undefined" && SiteVisualEditor.core) || null;
var _editorMod = (typeof SiteVisualEditor !== "undefined" && SiteVisualEditor.editor) || null;
var _ghMod = (typeof SiteVisualEditor !== "undefined" && SiteVisualEditor.githubPublish) || null;

var SiteVisualEditor$Bundle = {
  version: "{{VERSION}}",
  applyDecorations: _coreMod ? _coreMod.applyDecorations : null,
  snapshotFromDOM: _coreMod ? _coreMod.snapshotFromDOM : null,
  Editor: _editorMod ? _editorMod.Editor : null,
  createGithubPublisher: _ghMod ? _ghMod.createGithubPublisher : null,
  GithubApi: _ghMod ? _ghMod.GithubApi : null,
  start: function(opts){
    if(typeof window === "undefined") return null;
    if(_coreMod && _coreMod.applyDecorations && opts && opts.fields){
      _coreMod.applyDecorations({ fields: opts.fields, storageKey: opts.storageKey, theme: opts.theme });
    }
    if(_editorMod && _editorMod.Editor && opts && opts.fields){
      var pubFn = null;
      if(_ghMod && _ghMod.createGithubPublisher && opts.github && opts.github.token){
        var pub = _ghMod.createGithubPublisher(opts.github, opts.github.publishOpts);
        pubFn = function(data){
          var ed = new _editorMod.Editor(opts);
          return pub.publishBundle(ed.generateBundle());
        };
      }
      var ed = new _editorMod.Editor(opts);
      if(pubFn) ed.onPublish = pubFn;
      return ed.init();
    }
    return null;
  }
};

// 自动初始化（可选）
try{
  if(typeof window !== "undefined" && window.SiteVisualEditorAutoInitConfig){
    var _cfg = window.SiteVisualEditorAutoInitConfig;
    var _qs = location.search;
    if(_qs.indexOf("?edit=1") !== -1 || _qs.indexOf("&edit=1") !== -1){
      SiteVisualEditor$Bundle.start(_cfg);
    } else if(_cfg.fields && _cfg.storageKey){
      _coreMod.applyDecorations({ fields: _cfg.fields, storageKey: _cfg.storageKey, theme: _cfg.theme });
    }
  }
}catch(e){}

if(typeof window !== "undefined"){ window.SiteVisualEditor = SiteVisualEditor$Bundle; }
return SiteVisualEditor$Bundle;
});
