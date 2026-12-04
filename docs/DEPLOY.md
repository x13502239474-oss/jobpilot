# 部署说明

JobPilot 由两部分组成：

- **前端**：Vite 构建出的静态站点（`dist/`），内含 Service Worker 与 Manifest，必须通过 **HTTPS** 或 `localhost` 访问才能启用 PWA 安装与离线缓存。
- **服务端**：Express（`server/`），提供 AI 代理、可选同步、以及可选的静态托管。

有两种部署形态，按需选择。

---

## 方案 A：单机 Node 部署（最简单，推荐）

服务端会直接托管 `dist/`，同源访问，无需处理 CORS。

```bash
git clone <your-repo> jobpilot
cd jobpilot
npm ci
cp .env.example .env
vim .env                 # 至少确认 PORT / AI_* 配置
npm run build
npm start                # 默认 http://0.0.0.0:8787
```

用 systemd 守护：

```ini
# /etc/systemd/system/jobpilot.service
[Unit]
Description=JobPilot
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/jobpilot
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server/index.js
Restart=always
RestartSec=3
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now jobpilot
```

数据落在 `./data/jobpilot.db`（可用 `DB_FILE` 改到持久盘），**务必备份该文件**。

---

## 方案 B：Nginx 反代 + HTTPS

```nginx
server {
  listen 443 ssl http2;
  server_name jobpilot.example.com;

  ssl_certificate     /etc/letsencrypt/live/jobpilot.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/jobpilot.example.com/privkey.pem;

  root /opt/jobpilot/dist;
  index index.html;

  # 带 hash 的静态资源长缓存
  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  # Service Worker / HTML 不缓存，保证更新能生效
  location = /sw.js {
    add_header Cache-Control "no-cache";
  }
  location = /index.html {
    add_header Cache-Control "no-cache";
  }

  location /api/ {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 120s;      # AI 调用可能较慢
  }

  # SPA 路由回退
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

此时 `CORS_ORIGIN` 可设为 `*`（同源）或具体域名。

---

## 方案 C：静态托管 + 独立 API

前端可放 Vercel / Netlify / Cloudflare Pages / 对象存储，后端单独部署：

1. 部署 `server/` 到任意 Node 环境，暴露 `https://api.example.com`；
2. 前端构建后，在 App 内「我的 → 设置 → API Base URL」填 `https://api.example.com`（也可在构建前改默认值）；
3. 服务端 `.env` 设置 `CORS_ORIGIN=https://jobpilot.example.com`；
4. 确认静态托管对 SPA 路由回退到 `index.html`，且 `/sw.js` 不被缓存。

> 跨域时浏览器会先发 `OPTIONS` 预检，服务端已统一处理。

---

## 方案 D：GitHub Pages（仅前端，零成本）

仓库已内置 `.github/workflows/deploy-pages.yml`：push 到 `master` 即自动执行
`npm ci → typecheck → 单测 → build → 发布`。

1. 仓库 **Settings → Pages → Build and deployment → Source 选「GitHub Actions」**；
2. push 后等待 Actions 完成，地址形如 `https://<user>.github.io/jobpilot/`；
3. 首次访问后即可「添加到主屏幕」。

注意：

- 免费账号的 Pages **只支持 public 仓库**（私有仓库需 GitHub Pro/Team）；
- 项目页部署在子路径，构建时通过 `VITE_BASE=/jobpilot/` 注入，`404.html` 由工作流复制 `index.html` 实现 SPA 回退；
- **Pages 上没有 Node 后端**：AI 与同步会显示「服务端不可达」，自动降级为本地规则。要启用 AI，请按方案 A/B 单独部署 `server/`，再在 App 的「我的 → 设置 → API Base URL」里填后端地址（需在后端 `CORS_ORIGIN` 放行 Pages 域名）。

---

## 数据库

- 默认 SQLite（`node:sqlite`，无需安装数据库）。
- 首次启动自动执行 `server/database/migrations/*.sql`，`_migrations` 表记录版本。
- 备份：直接复制 `data/jobpilot.db`（WAL 模式下建议先停服，或用 `sqlite3 jobpilot.db ".backup backup.db"`）。
- 迁移到 PostgreSQL：`001_init.sql` 的字段与前端 `types.ts` 对应，仅需替换自增/JSON 类型与 `INTEGER` 布尔。

---

## PWA 上线检查清单

- [ ] 站点为 HTTPS（或 localhost）
- [ ] `/manifest.webmanifest` 可访问，`start_url` 与 `scope` 为 `/`
- [ ] `/sw.js` 返回 `Cache-Control: no-cache`
- [ ] 图标 `icons/icon-192.png`、`icons/icon-512.png`、`apple-touch-icon.png` 可访问
- [ ] iPhone Safari 打开 → 分享 → 添加到主屏幕 → 独立窗口打开无地址栏
- [ ] 断网后重新打开仍能看到应用外壳与本地数据
- [ ] 「我的 → 设置」中的 API Base 与服务端一致

---

## 常见问题

**Q：安装到主屏幕后打不开 / 白屏？**
A：多半是 `start_url` 或静态资源 404。检查 Nginx `try_files`，并确认构建产物部署在根路径（`base: '/'`）。

**Q：AI 一直提示未配置？**
A：`GET /api/ai/status` 查看返回。需要 `AI_PROVIDER`、`AI_API_KEY`、`AI_MODEL` 同时存在，改完 `.env` 要重启进程。

**Q：导出 PDF 中文乱码？**
A：本项目用系统打印生成 PDF，使用系统字体（苹方 / 微软雅黑 / Noto Sans CJK）。若服务器端渲染 PDF，需要额外嵌入中文字体，本项目未采用该方案。

**Q：数据会同步到服务器吗？**
A：默认不会。只有你在「数据与备份 → 服务端同步」里填写同步码并点上传，才会保存一份整包快照。
