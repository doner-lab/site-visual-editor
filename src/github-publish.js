/**
 * site-visual-editor — GitHub Pages 发布模块
 * 
 * 职责：通过 GitHub REST API 把生成的 content-override.js 写回仓库指定路径
 * 
 * 用法：
 *   import { createGithubPublisher } from 'site-visual-editor/src/github-publish.js';
 *   var pub = createGithubPublisher({ owner:'xxx', repo:'xxx', token:'ghp_xxx' });
 *   pub.publish([{ path:'assets/js/content-override.js', content:'...', message:'...' }]);
 */

(function(global, factory){
  'use strict';
  if(typeof module === 'object' && module.exports){
    module.exports = factory();
  }else if(typeof define === 'function' && define.amd){
    define([], factory);
  }else{
    global.SiteVisualEditor = global.SiteVisualEditor || {};
    global.SiteVisualEditor.githubPublish = factory();
  }
})(typeof self !== 'undefined' ? self : this, function(){

  function b64(str){
    // 兼容 UTF-8 的 base64
    return btoa(unescape(encodeURIComponent(str)));
  }

  /**
   * GitHub REST API 客户端
   */
  function GithubApi(opts){
    this.owner = opts.owner;
    this.repo = opts.repo;
    this.token = opts.token;
    this.branch = opts.branch || 'main';
    this.apiBase = opts.apiBase || 'https://api.github.com';
  }

  GithubApi.prototype._headers = function(){
    return {
      'Authorization': 'Bearer ' + this.token,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  };

  GithubApi.prototype.getFile = async function(path){
    var url = this.apiBase + '/repos/' + this.owner + '/' + this.repo + '/contents/' + encodeURIComponent(path);
    var r = await fetch(url, { headers: this._headers() });
    if(r.status === 404) return { exists: false, sha: null, content: null };
    if(!r.ok) throw new Error('GET ' + path + ': ' + r.status + ' ' + (await r.text()).slice(0, 200));
    var data = await r.json();
    var decoded = null;
    if(data.content && data.encoding === 'base64'){
      try{ decoded = atob(data.content.replace(/\n/g, '')); }catch(e){}
    }
    return { exists: true, sha: data.sha || null, content: decoded };
  };

  GithubApi.prototype.putFile = async function(path, content, sha, message){
    var url = this.apiBase + '/repos/' + this.owner + '/' + this.repo + '/contents/' + encodeURIComponent(path);
    var body = {
      message: message || 'site-visual-editor: update',
      content: b64(content),
      branch: this.branch
    };
    if(sha) body.sha = sha;
    var r = await fetch(url, {
      method: 'PUT',
      headers: this._headers(),
      body: JSON.stringify(body)
    });
    if(!r.ok) throw new Error('PUT ' + path + ': ' + r.status + ' ' + (await r.text()).slice(0, 300));
    return await r.json();
  };

  GithubApi.prototype.testAuth = async function(){
    var r = await fetch(this.apiBase + '/repos/' + this.owner + '/' + this.repo, { headers: this._headers() });
    if(r.ok){
      var d = await r.json();
      return { ok: true, fullName: d.full_name, defaultBranch: d.default_branch };
    }
    return { ok: false, status: r.status };
  };

  /**
   * 发布器 — 把 Editor.generateBundle() 的结果写到 GitHub
   * 
   * @param {Object} apiConfig  { owner, repo, token, branch }
   * @param {Object} [opts]     { overrideJsPath, jsonPath, message }
   */
  function createGithubPublisher(apiConfig, opts){
    opts = opts || {};
    var api = new GithubApi(apiConfig);
    var overrideJsPath = opts.overrideJsPath || 'assets/js/content-override.js';
    var jsonPath = opts.jsonPath || null;  // 可选：同时存一份 JSON 快照

    return {
      api: api,

      testAuth: function(){ return api.testAuth(); },

      /**
       * 发布 editor 生成的 bundle
       * @param {Object} bundle  - Editor.generateBundle() 的返回值
       * @returns {Promise<Array>} 每个文件的 { path, ok, commitSha }
       */
      publishBundle: async function(bundle){
        var files = [];
        files.push({ path: overrideJsPath, content: bundle.js });
        if(jsonPath) files.push({ path: jsonPath, content: bundle.json });
        return this.publishFiles(files);
      },

      /**
       * 发布多文件
       * @param {Array} files - [{ path, content, message? }]
       */
      publishFiles: async function(files){
        var results = [];
        var msgPrefix = opts.message || 'site-visual-editor update';
        for(var i = 0; i < files.length; i++){
          var f = files[i];
          try{
            var existing = await api.getFile(f.path);
            var commit = await api.putFile(
              f.path, f.content,
              existing.exists ? existing.sha : null,
              f.message || (msgPrefix + ' (' + new Date().toISOString().slice(0, 19) + 'Z)')
            );
            results.push({ path: f.path, ok: true, commitSha: commit.commit ? commit.commit.sha.slice(0, 7) : '?' });
          }catch(err){
            results.push({ path: f.path, ok: false, error: err.message });
          }
        }
        return results;
      }
    };
  }

  return {
    GithubApi: GithubApi,
    createGithubPublisher: createGithubPublisher
  };
});
