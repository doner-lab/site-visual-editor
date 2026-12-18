# site-visual-editor 🎨

> **在任意静态网站上实现可视化装修 — 点哪里改哪里、实时预览、一键发布到 GitHub Pages。**
> 零依赖、纯前端、一行 script 标签启用。

---

## ✨ 特性

| 特性 | 说明 |
|------|------|
| 🔒 安全 | 密码保护（可自定义），只有 URL 带 `?edit=1` 才进入编辑模式 |
| ⚡ 实时预览 | 点一下 → 编辑 → ✓ Apply → **页面立即更新** |
| 💾 自动保存 | 每次修改写入浏览器 localStorage，刷新不丢 |
| 🚀 一键发布 | 配置 GitHub Token 后，按钮推送 `content-override.js` 到仓库 |
| 🌍 多页面 | 注册任意页面的任意元素（首页/关于/产品详情…） |
| 📦 零构建 | 不需要 Webpack/Vite — `<script>` 标签直接用 |
| 🎯 全类型 | 支持 `text` / `html` / `href` / `attribute` 四种字段类型 |
| 🌐 i18n 友好 | 所有 UI 文案可配置成任意语言 |

---

## 📦 安装

### 方式 1：npm（推荐）

```bash
npm install site-visual-editor
```

### 方式 2：CDN（最快上手）

```html
<script src="https://unpkg.com/site-visual-editor@1/dist/site-visual-editor.min.js"></script>
```

### 方式 3：下载本地

[从 GitHub Release 下载](https://github.com/doner-lab/site-visual-editor/releases) `site-visual-editor.min.js`

---

## 🚀 快速开始（3 步）

### 第 1 步：在 HTML 底部引入 + 配置

```html
<script src="assets/js/site-visual-editor.min.js"></script>
<script>
SiteVisualEditor.start({
  storageKey: 'my_site_build_v1',
  password: 'admin123',
  fields: [
    { key: 'heroTitle', selector: 'h1.hero-title', label: 'Hero 主标题', type: 'html' },
    { key: 'heroSub',   selector: 'p.hero-sub',    label: 'Hero 副标题', type: 'html' },
    { key: 'heroCta',   selector: 'a.btn-primary',  label: 'CTA 按钮文字', type: 'text' },
    { key: 'footerYear', selector: 'footer .year', label: '版权年份', type: 'text' },
    { key: 'footerBrand',selector: 'footer .brand',label: '品牌名', type: 'text' }
  ]
});
</script>
```

### 第 2 步：普通访问（自动应用已保存的装修）

```
https://your-site.com/
```

如果你之前用编辑器改了 Hero 标题 → 直接生效！**普通访客看不到任何编辑 UI。**

### 第 3 步：编辑模式（URL 加 `?edit=1`）

```
https://your-site.com/?edit=1
```

→ 输入密码 → **所有可编辑元素蓝虚线框高亮** → 点哪里改哪里 💫

---

## 🎯 完整 API

### `SiteVisualEditor.start(config)` — 最便捷入口

```javascript
SiteVisualEditor.start({
  // ========== 必填 ==========
  fields: [ /* 见下方 fields 格式 */ ],

  // ========== 可选 ==========
  storageKey: 'my_site_build_v1',     // localStorage 存储键
  password: 'admin123',               // 编辑模式密码
  editParam: 'edit',                   // URL 参数名（默认 edit，?edit=1 进入）
  theme: {                             // 主题变量（可选）
    brandRed: '#DC002F',
    darkHeader: '#2E3133',
    customCSS: '...'
  },
  github: {                            // 一键发布配置（可选）
    owner: 'your-github-user',
    repo: 'your-pages-repo',
    token: 'ghp_xxx...',               // PAT 需要 repo scope
    branch: 'main',
    publishOpts: {
      overrideJsPath: 'assets/js/content-override.js',
      jsonPath: null,                  // 设了就同时存 JSON 快照
      message: 'site-visual-editor update'
    }
  },
  i18n: {                              // 全量文案覆盖（可选）
    pwPrompt: '🔓 请输入密码：',
    toolbarTitle: '✏️ 装修模式',
    btnSave: '💾 保存',
    btnPublish: '🚀 发布',
    btnExit: '退出',
    // ... 更多字段见 src/editor.js DEFAULT_I18N
  }
});
```

### `fields` 格式

```javascript
fields: [
  {
    key: 'heroTitle',                  // 字段唯一 key（存到 localStorage 的键）
    selector: 'section.hero h1',       // CSS selector（querySelector）
    label: '首页 Hero 主标题',          // tooltip 悬停提示
    type: 'html'                       // text | html | href | attribute
  },
  // ...
]
```

| type | 作用 | 应用方式 |
|------|------|----------|
| `text`（默认）| 纯文本 | `el.textContent = val` |
| `html` | 富文本，支持 `<br>` 换行 | `el.innerHTML = val.replace(/\n/g,'<br>')` |
| `href` | 修改链接地址 | `el.setAttribute('href', val)` |
| `attribute` | 修改任意属性 | `el.setAttribute(attr, val)`，额外传 `attr: 'title'` |

### 模块化使用（import）

```javascript
import { Editor, applyDecorations, createGithubPublisher } from 'site-visual-editor';

// 运行时静默应用
applyDecorations({ fields, storageKey: 'my_build' });

// 初始化可视化编辑器（在 URL ?edit=1 时自动激活）
var ed = Editor.init({
  fields, storageKey: 'my_build', password: 'admin123'
});

// 生成发布内容
var bundle = ed.generateBundle();
// → { json: '...', js: '(function(){...})()' }

// 一键发到 GitHub Pages
var pub = createGithubPublisher({ owner:'xxx', repo:'xxx', token:'ghp_xxx' });
await pub.publishBundle(bundle);
// → [{ path: 'assets/js/content-override.js', ok: true, commitSha: 'abc1234' }]
```

---

## 📂 文件结构

```
site-visual-editor/
├── package.json
├── README.md
├── LICENSE
├── CHANGELOG.md
├── src/
│   ├── index.js           ← 统一入口（main）
│   ├── core.js            ← 运行时装修应用器
│   ├── editor.js          ← 可视化编辑器 UI
│   └── github-publish.js  ← GitHub Pages 发布模块
├── dist/
│   ├── site-visual-editor.js      ← UMD 打包版（浏览器直接 script 引入）
│   ├── site-visual-editor.min.js  ← 压缩版（推荐生产用，~14KB gzip）
│   └── site-visual-editor.cjs     ← CommonJS 打包版
├── examples/
│   ├── simple.html        ← 最简使用示例
│   └── advanced.html      ← 多页面 + GitHub 发布
└── .github/workflows/
    └── publish.yml        ← npm publish on release
```

---

## 🔐 GitHub Token 配置

一键发布需要 **Personal Access Token (classic)**：

```
GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
  → Generate new token
  → Scope: ✅ repo (完整仓库访问)
  → 生成 → 复制 ghp_xxx...
```

然后在 HTML 里配：

```javascript
SiteVisualEditor.start({
  fields: [...],
  github: {
    owner: 'your-github-username',
    repo: 'your-pages-repo-name',
    token: 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
  }
});
```

**安全提示**：Token 会留在浏览器 localStorage。推荐在 admin 后台单独配置，或者发布后立刻删 Token。

---

## 📝 工作流程示例

### 场景：Nucsen 工业仪表网站装修

```html
<!-- 在 index.html / about.html / products.html 共用 -->
<script src="assets/js/site-visual-editor.min.js"></script>
<script>
SiteVisualEditor.start({
  storageKey: 'nucsen_build_v1',
  password: 'admin123',
  fields: [
    // 首页
    { key:'hTitle', selector:'h1.hero-title', label:'Hero 主标题', type:'html' },
    { key:'hSub',   selector:'p.hero-sub',    label:'Hero 副标题', type:'html' },
    { key:'s1v',    selector:'div.stat-block:nth-child(1) .stat-num',  label:'统计1 数字', type:'text' },
    { key:'s1l',    selector:'div.stat-block:nth-child(1) .stat-label',label:'统计1 标签', type:'text' },
    // About 页（在 about.html 上才匹配）
    { key:'aStoryTitle', selector:'main article:first-of-type h2', label:'About 主标题', type:'html' },
    { key:'aStoryP1',    selector:'main article:first-of-type p:nth-of-type(1)', label:'About 段落1', type:'html' },
    // 跨页面（footer）
    { key:'ftYear',  selector:'footer .footer-bottom',  label:'版权年份', type:'text' },
    { key:'ftBrand', selector:'footer .logo-text, footer .font-extrabold', label:'品牌名', type:'text' }
  ]
});
</script>
```

**访问 `index.html?edit=1`** → 编辑 Hero、Stats → 点 💾 保存 → 点 🚀 发布 → 30 秒后线上生效 ✅

---

## 🔨 开发者

### 构建

```bash
git clone https://github.com/doner-lab/site-visual-editor.git
cd site-visual-editor
npm install
npm run build:all   # 生成 dist/*.js
npm run build:min   # 只生成压缩版
```

### 发布 npm

```bash
npm login
npm version patch   # 自动更新 package.json 版本
npm publish --access public
```

### GitHub Release + Workflow

仓库已配 `.github/workflows/publish.yml` — push tag 自动构建并发布 npm + GitHub Release。

---

## 📜 License

MIT © Alish Technology / Nucsen

---

## 🙏 Inspired by

- [Decap CMS](https://decapcms.org/)（Headless CMS 理念）
- [Contentful Live Preview](https://www.contentful.com/developers/docs/references/live-preview/)（实时预览思路）
- 无数在 CMS 和 Static Site 之间挣扎的前端工程师

---

## 🐛 Bug / 贡献

Issue / PR 欢迎！→ https://github.com/doner-lab/site-visual-editor/issues
