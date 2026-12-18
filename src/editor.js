/**
 * site-visual-editor — 可视化编辑器 UI
 * 
 * 职责：
 *   1. 检测 URL 参数 ?edit=1 是否开启编辑模式
 *   2. 密码保护 + localStorage 记住登录态
 *   3. 给所有 fields 注册的元素加蓝虚线框高亮
 *   4. 浮动工具条（保存/发布/退出）
 *   5. 点击弹窗 — 实时编辑 + 预览 + localStorage 持久化
 */

(function(global, factory){
  'use strict';
  if(typeof module === 'object' && module.exports){
    module.exports = factory();
  }else if(typeof define === 'function' && define.amd){
    define(['./core'], factory);
  }else{
    global.SiteVisualEditor = global.SiteVisualEditor || {};
    global.SiteVisualEditor.editor = factory(global.SiteVisualEditor.core);
  }
})(typeof self !== 'undefined' ? self : this, function(core){

  core = core || (function(){ try{ return require('./core'); }catch(e){ return null; } })();
  var q = core ? core.q : function(s){ try{return document.querySelector(s);}catch(e){return null;} };
  var applyDecorations = core ? core.applyDecorations : function(){};

  /* ====== 可配置默认文案（支持 i18n）====== */
  var DEFAULT_I18N = {
    pwPrompt: '🔓 装修模式请输入密码：',
    pwWrong: '密码错误',
    toolbarTitle: '✏️ 装修模式',
    btnSave: '💾 保存本地',
    btnPublish: '🚀 发布到网站',
    btnExit: '退出装修模式',
    hintStart: '点页面上的虚线框元素开始编辑',
    hintSaved: '✓ 已保存本地 ({n} 项)',
    hintSavedAuto: '✓ 自动保存',
    editLabel: '📝 编辑',
    btnApply: '✓ 应用修改',
    btnCancel: '取消',
    publishNoToken: '⚠️ 未配置发布 Token！请先在 admin 后台配置 GitHub Token。',
    publishSuccess: '🎉 发布成功！30 秒后线上生效',
    publishFailing: '📤 发布中...',
    publishError: '✗ 发布失败: {err}',
    exitConfirm: '确定退出装修模式？未发布的修改只在本地。'
  };

  /* ====== 编辑器 CSS（全部 scoped 到 body[data-sve="edit"]）====== */
  var EDITOR_CSS = [
    'body[data-sve="edit"] { cursor: crosshair; }',
    'body[data-sve="edit"] .sve-editable {',
    '  outline: 2px dashed #DC002F;',
    '  outline-offset: 2px;',
    '  cursor: text;',
    '  position: relative;',
    '  transition: outline-color .15s, background-color .15s;',
    '}',
    'body[data-sve="edit"] .sve-editable:hover {',
    '  outline-color: #2563eb;',
    '  background: rgba(37,99,235,.06);',
    '}',
    'body[data-sve="edit"] .sve-editable::after {',
    '  content: attr(data-sve-label);',
    '  position: absolute; top: -26px; left: 0;',
    '  background: #1e293b; color: #fff; font-size: 11px;',
    '  padding: 3px 8px; border-radius: 4px; white-space: nowrap;',
    '  z-index: 999; opacity: 0; transition: opacity .15s; pointer-events: none;',
    '}',
    'body[data-sve="edit"] .sve-editable:hover::after { opacity: 1; }',
    'body[data-sve="edit"] .sve-editing {',
    '  outline: 2px solid #2563eb !important;',
    '  background: #eff6ff !important;',
    '}',
    '#sve-toolbar {',
    '  position: fixed; bottom: 24px; right: 24px; z-index: 99999;',
    '  background: linear-gradient(180deg,#1e293b 0%,#0f172a 100%);',
    '  color: #fff; padding: 14px 16px; border-radius: 12px;',
    '  box-shadow: 0 20px 60px rgba(0,0,0,.35);',
    '  font-family: -apple-system,"Segoe UI",Roboto,sans-serif; font-size: 13px;',
    '  min-width: 240px; backdrop-filter: blur(10px);',
    '}',
    '#sve-toolbar h4 { margin:0 0 10px; font-size:11px; font-weight:700; color:#fbbf24; letter-spacing:2px; text-transform:uppercase; }',
    '#sve-toolbar .sve-row { display:flex; gap:8px; margin-bottom:8px; }',
    '#sve-toolbar button {',
    '  flex:1; padding:9px 10px; border:none; border-radius:6px; cursor:pointer;',
    '  font-size:12px; font-weight:600; transition:all .15s;',
    '}',
    '#sve-toolbar button:hover { transform:translateY(-1px); opacity:.9; }',
    '#sve-toolbar .sve-save { background:linear-gradient(180deg,#10b981,#059669); color:#fff; }',
    '#sve-toolbar .sve-pub  { background:linear-gradient(180deg,#DC002F,#B80028); color:#fff; }',
    '#sve-toolbar .sve-exit { background:linear-gradient(180deg,#475569,#334155); color:#fff; }',
    '#sve-toolbar .sve-status { font-size:11px; color:#94a3b8; margin-top:8px; border-top:1px solid #334155; padding-top:8px; }',
    '#sve-toolbar .sve-status.ok { color:#34d399; }',
    '#sve-toolbar .sve-status.err { color:#f87171; }',
    '#sve-toolbar .sve-status.info { color:#60a5fa; }',
    '#sve-editor-mask {',
    '  position:fixed; inset:0; background:rgba(15,23,42,.55); backdrop-filter:blur(4px);',
    '  display:none; align-items:flex-start; justify-content:center;',
    '  padding-top:10vh; z-index:100000; animation:sveFadeIn .2s;',
    '}',
    '#sve-editor-mask.active { display:flex; }',
    '@keyframes sveFadeIn { from{opacity:0} to{opacity:1} }',
    '#sve-editor {',
    '  background:#fff; border-radius:14px; padding:22px;',
    '  width:min(620px,92vw); box-shadow:0 25px 80px rgba(0,0,0,.3);',
    '  animation:sveSlideUp .25s;',
    '}',
    '@keyframes sveSlideUp { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }',
    '#sve-editor label { font-size:12px; color:#64748b; font-weight:600; margin-bottom:8px; display:block; }',
    '#sve-editor textarea, #sve-editor input[type="text"] {',
    '  width:100%; padding:12px 14px; border:1.5px solid #e2e8f0; border-radius:8px;',
    '  font-size:14px; font-family:inherit; outline:none; resize:vertical; box-sizing:border-box;',
    '  transition:border-color .15s, box-shadow .15s;',
    '}',
    '#sve-editor textarea:focus, #sve-editor input[type="text"]:focus {',
    '  border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.12);',
    '}',
    '#sve-editor .sve-btns { display:flex; gap:8px; margin-top:14px; }',
    '#sve-editor .sve-btns button {',
    '  padding:9px 18px; border:none; border-radius:6px; cursor:pointer;',
    '  font-weight:600; font-size:13px; transition:all .15s;',
    '}',
    '#sve-editor .sve-btns .sve-ok { background:#10b981; color:#fff; }',
    '#sve-editor .sve-btns .sve-ok:hover { background:#059669; }',
    '#sve-editor .sve-btns .sve-cancel { background:#f1f5f9; color:#475569; }',
    '#sve-editor .sve-btns .sve-cancel:hover { background:#e2e8f0; }'
  ].join('\n');

  /* ====== 编辑器主类 ====== */
  function Editor(opts){
    opts = opts || {};
    this.fields = opts.fields || [];
    this.storageKey = opts.storageKey || 'site_build_v1';
    this.authKey = (opts.storageKey || 'site_build_v1') + '_auth';
    this.editParam = opts.editParam || 'edit';
    this.password = opts.password || 'admin123';
    this.i18n = Object.assign({}, DEFAULT_I18N, opts.i18n || {});
    this.data = null;
    this._currentEdit = null;
    this._boundClick = this._onFieldClick.bind(this);
  }

  Editor.prototype.init = function(){
    // 1. 检查 URL 参数
    var isEdit = this._detectEditMode();
    if(!isEdit) return null;

    // 2. 密码保护
    if(!this._authenticate()) return null;

    // 3. 读取已有数据
    this._loadData();

    // 4. 先静默应用一次（让之前保存的数据先生效）
    applyDecorations({ fields: this.fields, storageKey: this.storageKey });

    // 5. 注入 UI
    this._injectCSS();
    this._injectToolbar();
    this._injectEditorMask();

    // 6. 标记所有可编辑元素
    this._decorateAll();

    // 7. 事件绑定
    document.addEventListener('click', this._boundClick, true);

    // 8. body 标记
    document.body.setAttribute('data-sve', 'edit');

    return this;
  };

  Editor.prototype._detectEditMode = function(){
    var qs = location.search;
    // 支持 ?edit=1 或 ?edit=true 或 URL hash 里带 edit
    return qs.indexOf('?' + this.editParam + '=1') !== -1 ||
           qs.indexOf('&' + this.editParam + '=1') !== -1 ||
           qs.indexOf('?' + this.editParam + '=true') !== -1 ||
           qs.indexOf('&' + this.editParam + '=true') !== -1;
  };

  Editor.prototype._authenticate = function(){
    try{
      if(localStorage.getItem(this.authKey) === '1') return true;
    }catch(e){}
    var pw = prompt(this.i18n.pwPrompt, '');
    if(pw === this.password){
      try{ localStorage.setItem(this.authKey, '1'); }catch(e){}
      return true;
    }
    console.warn('[site-visual-editor] wrong password — edit denied');
    return false;
  };

  Editor.prototype._loadData = function(){
    try{ this.data = JSON.parse(localStorage.getItem(this.storageKey) || 'null') || {}; }
    catch(e){ this.data = {}; }
    return this.data;
  };

  Editor.prototype._saveData = function(){
    try{ localStorage.setItem(this.storageKey, JSON.stringify(this.data || {})); }
    catch(e){}
  };

  Editor.prototype._injectCSS = function(){
    if(q('style[data-sve-css]')) return;
    var s = document.createElement('style');
    s.setAttribute('data-sve-css', '1');
    s.textContent = EDITOR_CSS;
    document.head.appendChild(s);
  };

  Editor.prototype._injectToolbar = function(){
    document.body.insertAdjacentHTML('beforeend', [
      '<div id="sve-toolbar" role="dialog" aria-label="Visual Editor Toolbar">',
      '  <h4>' + this.i18n.toolbarTitle + '</h4>',
      '  <div class="sve-row"><button class="sve-save" id="sveSave">' + this.i18n.btnSave + '</button></div>',
      '  <div class="sve-row"><button class="sve-pub"  id="svePub">'  + this.i18n.btnPublish + '</button></div>',
      '  <div class="sve-row"><button class="sve-exit" id="sveExit">' + this.i18n.btnExit + '</button></div>',
      '  <div class="sve-status" id="sveStatus">' + this.i18n.hintStart + '</div>',
      '</div>'
    ].join(''));
    var self = this;
    document.getElementById('sveSave').addEventListener('click', function(){
      self._saveData();
      self._setStatus(self.i18n.hintSaved.replace('{n}', Object.keys(self.data||{}).length), 'ok');
    });
    document.getElementById('sveExit').addEventListener('click', function(){
      self._exit();
    });
    document.getElementById('svePub').addEventListener('click', function(){
      self._publish();
    });
  };

  Editor.prototype._injectEditorMask = function(){
    document.body.insertAdjacentHTML('beforeend', [
      '<div id="sve-editor-mask" role="dialog" aria-modal="true">',
      '  <div id="sve-editor">',
      '    <label id="sveEditLabel">' + this.i18n.editLabel + '</label>',
      '    <textarea id="sveEditorTA" rows="4"></textarea>',
      '    <div class="sve-btns">',
      '      <button class="sve-cancel" id="sveEditCancel">' + this.i18n.btnCancel + '</button>',
      '      <button class="sve-ok" id="sveEditOk">' + this.i18n.btnApply + '</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join(''));
    var self = this;
    document.getElementById('sveEditCancel').addEventListener('click', function(){ self._closeEditor(); });
    document.getElementById('sve-editor-mask').addEventListener('click', function(e){
      if(e.target === this) self._closeEditor();
    });
    document.getElementById('sveEditOk').addEventListener('click', function(){ self._applyEditor(); });
  };

  Editor.prototype._decorateAll = function(){
    var self = this;
    this.fields.forEach(function(f){
      var el = q(f.selector);
      if(el){
        el.classList.add('sve-editable');
        el.setAttribute('data-sve-field', f.key);
        el.setAttribute('data-sve-label', f.label || f.key);
        // 阻止原生行为（避免点链接跳转）
        el.addEventListener('click', self._boundClick, false);
      }
    });
  };

  Editor.prototype._onFieldClick = function(e){
    var el = e.target;
    // 向上找最近的 sve-editable
    while(el && el !== document.body){
      if(el.classList && el.classList.contains('sve-editable')){
        e.preventDefault();
        e.stopPropagation();
        var key = el.getAttribute('data-sve-field');
        var field = this.fields.find(function(f){ return f.key === key; });
        if(field) this._openEditor(field, el);
        return;
      }
      el = el.parentNode;
    }
  };

  Editor.prototype._openEditor = function(field, el){
    this._currentEdit = { field: field, el: el };
    var mask = document.getElementById('sve-editor-mask');
    var label = document.getElementById('sveEditLabel');
    var ta = document.getElementById('sveEditorTA');
    var isHtml = (field.type || 'text') === 'html';
    label.textContent = this.i18n.editLabel + ': ' + (field.label || field.key);
    ta.value = isHtml ? el.innerHTML.replace(/<br\s*\/?>/gi, '\n') : el.textContent.trim();
    ta.rows = isHtml ? 5 : 2;
    ta.style.height = isHtml ? '' : 'auto';
    mask.classList.add('active');
    el.classList.add('sve-editing');
    var self = this;
    setTimeout(function(){ ta.focus(); ta.select(); }, 50);
  };

  Editor.prototype._closeEditor = function(){
    if(this._currentEdit){
      this._currentEdit.el.classList.remove('sve-editing');
      this._currentEdit = null;
    }
    document.getElementById('sve-editor-mask').classList.remove('active');
  };

  Editor.prototype._applyEditor = function(){
    if(!this._currentEdit) return;
    var val = document.getElementById('sveEditorTA').value;
    var f = this._currentEdit.field;
    var el = this._currentEdit.el;
    var type = f.type || 'text';
    // 实时预览
    if(type === 'html'){
      el.innerHTML = val.replace(/\n/g, '<br>');
    }else if(type === 'href'){
      el.setAttribute('href', val);
    }else if(type === 'attribute'){
      el.setAttribute(f.attr || 'title', val);
    }else{
      el.textContent = val;
    }
    // 持久化
    this.data = this.data || {};
    this.data[f.key] = val;
    this._saveData();
    this._setStatus(this.i18n.hintSavedAuto, 'ok');
    this._closeEditor();
  };

  Editor.prototype._setStatus = function(msg, cls){
    var el = document.getElementById('sveStatus');
    if(el){ el.textContent = msg; el.className = 'sve-status' + (cls ? ' ' + cls : ''); }
  };

  Editor.prototype._exit = function(){
    if(!confirm(this.i18n.exitConfirm)) return;
    try{ localStorage.removeItem(this.authKey); }catch(e){}
    // 移除 ?edit=1 参数
    var url = location.pathname + location.search.replace(/[?&](edit|edit=1|edit=true)/g, '').replace(/^\?$/, '');
    location.href = url + (location.hash || '');
  };

  Editor.prototype._publish = function(){
    // 发布逻辑由用户注入 publishFn 或走 GitHub Publish 模块
    if(typeof this.onPublish === 'function'){
      var self = this;
      this._setStatus(this.i18n.publishFailing, 'info');
      Promise.resolve(this.onPublish(this.data)).then(function(result){
        if(result && result.ok !== false){
          self._setStatus(self.i18n.publishSuccess, 'ok');
        }else{
          self._setStatus(self.i18n.publishError.replace('{err}', (result && result.error) || 'unknown'), 'err');
        }
      }).catch(function(err){
        self._setStatus(self.i18n.publishError.replace('{err}', err.message || String(err)), 'err');
      });
    }else{
      alert(this.i18n.publishNoToken);
    }
  };

  /**
   * 生成可发布的 JSON / JS 文件内容
   */
  Editor.prototype.generateBundle = function(){
    var data = this.data || {};
    return {
      json: JSON.stringify(data, null, 2),
      js: '(function(){ var B=' + JSON.stringify(data) + ';\n' +
          '  // 应用数据到 DOM\n' +
          '  var R=' + JSON.stringify(this.fields) + ';\n' +
          '  R.forEach(function(f){ if(B[f.key]){ var e=document.querySelector(f.selector); if(e){ try{ if((f.type||"text")==="html") e.innerHTML=String(B[f.key]).replace(/\\n/g,"<br>"); else if((f.type||"text")==="href") e.setAttribute("href",B[f.key]); else if((f.type||"text")==="attribute") e.setAttribute(f.attr||"title",B[f.key]); else e.textContent=B[f.key]; }catch(err){} } } });\n' +
          '})();\n'
    };
  };

  /* ====== 静态便捷方法 ====== */

  /**
   * 一键初始化 — 最常用的入口
   * @param {Object} opts  配置对象（见 Editor constructor）
   * @returns {Editor|null}
   */
  Editor.init = function(opts){
    var ed = new Editor(opts);
    return ed.init();
  };

  return Editor;
});
