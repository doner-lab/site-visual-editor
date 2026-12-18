/**
 * site-visual-editor — 统一入口
 * 
 * 三种使用方式：
 * 
 * 1. <script src="site-visual-editor.min.js"></script>  → 全局 SiteVisualEditor
 * 2. import { Editor, applyDecorations } from 'site-visual-editor';
 * 3. const { Editor } = require('site-visual-editor');
 */

(function(exports){
  'use strict';

  // 动态加载子模块（浏览器环境用同步 require，打包时由 rollup/esbuild 处理）
  var core, Editor, githubPublish;
  try{ core = require('./core'); }catch(e){}
  try{ Editor = require('./editor'); }catch(e){}
  try{ githubPublish = require('./github-publish'); }catch(e){}

  // 运行时自动初始化检测（URL 带 ?edit=1 时自动调 Editor.init）
  function autoInitOnLoad(){
    if(typeof window === 'undefined') return;
    if(typeof window.SiteVisualEditorAutoInit === 'boolean' && window.SiteVisualEditorAutoInit === false) return;
    window.addEventListener('DOMContentLoaded', function(){
      if(typeof window !== 'undefined' && window.SiteVisualEditor && window.SiteVisualEditor._autoInitConfig){
        try{ window.SiteVisualEditor.Editor.init(window.SiteVisualEditor._autoInitConfig); }catch(e){}
      }
    });
  }

  var SiteVisualEditor = {
    version: '1.0.0',
    applyDecorations: core ? core.applyDecorations : undefined,
    snapshotFromDOM: core ? core.snapshotFromDOM : undefined,
    Editor: Editor ? Editor : undefined,
    createGithubPublisher: githubPublish ? githubPublish.createGithubPublisher : undefined,
    GithubApi: githubPublish ? githubPublish.GithubApi : undefined,
    /**
     * 最便捷入口 — 一步配置
     * <script>
     *   SiteVisualEditor.start({
     *     fields: [...],
     *     storageKey: 'my_build',
     *     password: 'admin123'
     *   });
     * </script>
     */
    start: function(opts){
      if(typeof window === 'undefined') return;
      // 先静默应用装修数据（非编辑模式也生效）
      if(core && opts.fields){
        core.applyDecorations({
          fields: opts.fields,
          storageKey: opts.storageKey,
          theme: opts.theme
        });
      }
      // 如果是编辑模式 URL → 初始化编辑器
      if(Editor && opts.fields){
        // 注入 publish 函数（如果用户配了 token）
        var publishFn = null;
        if(githubPublish && opts.github && opts.github.token){
          var pub = githubPublish.createGithubPublisher(opts.github, opts.github.publishOpts);
          publishFn = function(data){
            var bundle = (new Editor.Editor || new Editor(opts)).generateBundle();
            return pub.publishBundle(bundle);
          };
        }
        var ed = new Editor(opts);
        if(publishFn) ed.onPublish = publishFn;
        return ed.init();
      }
      return null;
    }
  };

  // 自动加载（script 标签引入后，任何 window.SiteVisualEditorConfig 会被消费）
  autoInitOnLoad();

  // 兼容各种导出
  if(typeof module !== 'undefined' && module.exports){
    module.exports = SiteVisualEditor;
  }
  // 浏览器全局
  if(typeof window !== 'undefined'){
    window.SiteVisualEditor = SiteVisualEditor;
  }

})(typeof self !== 'undefined' ? self : this);
