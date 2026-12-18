/**
 * site-visual-editor — 运行时装修应用器
 * 
 * 职责：
 *   1. 从 localStorage 读取之前保存的装修数据
 *   2. 根据 fields 注册表，把数据应用到对应 DOM 元素
 *   3. 注入主题 CSS（如果有 gRed/gDark 等配置）
 *   4. 零依赖、零副作用、try/catch 包裹
 * 
 * 使用：import { applyDecorations } from 'site-visual-editor/src/core.js'
 *      applyDecorations({ fields, storageKey, theme });
 */

(function(global, factory){
  'use strict';
  if(typeof module === 'object' && module.exports){
    // CommonJS / Node
    module.exports = factory();
  }else if(typeof define === 'function' && define.amd){
    // AMD
    define([], factory);
  }else{
    // Browser globals
    global.SiteVisualEditor = global.SiteVisualEditor || {};
    global.SiteVisualEditor.core = factory();
  }
})(typeof self !== 'undefined' ? self : this, function(){

  function q(sel){ try{ return document.querySelector(sel); }catch(e){ return null; } }
  function qa(sel){ try{ return document.querySelectorAll(sel); }catch(e){ return []; } }

  /**
   * 应用装修数据到 DOM（静默模式）
   * @param {Object} opts
   * @param {Array}  opts.fields    - [{key, selector, type, label}] 注册表
   * @param {string} [opts.storageKey] - localStorage key，默认 'site_build_v1'
   * @param {Object} [opts.theme]    - { brandRed, darkHeader, customCSS } 主题配置
   * @param {Object} [opts.data]     - 直接传入数据对象（优先级高于 storageKey）
   * @returns {Object} { applied: 应用数, total: 注册表总数 }
   */
  function applyDecorations(opts){
    opts = opts || {};
    var storageKey = opts.storageKey || 'site_build_v1';
    var fields = opts.fields || [];
    var data = opts.data;
    var applied = 0;

    // 1. 读取数据
    if(!data){
      try{ data = JSON.parse(localStorage.getItem(storageKey) || 'null'); }
      catch(e){ data = null; }
    }
    if(!data) return { applied: 0, total: fields.length };

    // 2. 应用主题 CSS
    if(opts.theme){
      injectTheme(opts.theme, data);
    }

    // 3. 逐字段应用
    fields.forEach(function(f){
      if(data[f.key] !== undefined && data[f.key] !== null && data[f.key] !== ''){
        var el = q(f.selector);
        if(el){
          try{
            var type = f.type || 'text';
            if(type === 'html'){
              el.innerHTML = String(data[f.key]).replace(/\\n/g, '<br>');
            }else if(type === 'attribute'){
              // attribute 模式: selector 选中元素后设置 data-attr 属性
              var attr = f.attr || 'title';
              el.setAttribute(attr, data[f.key]);
            }else if(type === 'href'){
              el.setAttribute('href', data[f.key]);
            }else{
              el.textContent = data[f.key];
            }
            applied++;
          }catch(err){ /* 静默忽略 */ }
        }
      }
    });

    return { applied: applied, total: fields.length };
  }

  function injectTheme(theme, data){
    var css = '';
    if((data.brandRed || theme.brandRed) && !theme.skipBrandCSS){
      css += ':root { --brand-red: ' + (data.brandRed || theme.brandRed) + '; }\n';
    }
    if((data.darkHeader || theme.darkHeader) && !theme.skipDarkCSS){
      var sel = theme.headerSelector || '.site-header, header.site-header';
      var fsel = theme.footerSelector || '.site-footer, footer.site-footer';
      css += sel + ', ' + fsel + ' { background: ' + (data.darkHeader || theme.darkHeader) + ' !important; }\n';
    }
    if(theme.customCSS){
      css += theme.customCSS + '\n';
    }
    if(css){
      var s = document.createElement('style');
      s.setAttribute('data-sve-theme', '1');
      s.textContent = css;
      document.head.appendChild(s);
    }
  }

  /**
   * 从 DOM 当前状态反推 — 把现有元素的 textContent/innerHTML 抓出来当初始值
   * @param {Array} fields 注册表
   * @returns {Object} { fieldKey: currentValue }
   */
  function snapshotFromDOM(fields){
    var snap = {};
    (fields || []).forEach(function(f){
      var el = q(f.selector);
      if(el){
        try{
          snap[f.key] = (f.type === 'html') ? el.innerHTML.replace(/<br\s*\/?>/gi, '\n') : el.textContent.trim();
        }catch(e){}
      }
    });
    return snap;
  }

  return {
    applyDecorations: applyDecorations,
    injectTheme: injectTheme,
    snapshotFromDOM: snapshotFromDOM,
    q: q,
    qa: qa
  };
});
