# 腾讯云部署指南（玄机六爻）

本项目为**纯前端静态网站**，构建产物全部输出在 `dist/` 目录，无需后端服务器或数据库即可直接上线。

> **上线前必读**
>
> 1. **务必开启 HTTPS**。「摇手机起卦」（DeviceMotion）、复制卦象到剪贴板等能力，浏览器只在 HTTPS 下开放。COS / CDN / EdgeOne 都可一键申请免费证书。
> 2. **字体已本地托管**（不再使用在大陆无法访问的 Google Fonts）。`dist/assets/` 下会有数百个 `.woff2/.woff` 字体切片（共约 20MB），浏览器只按需下载页面实际用到的几个切片（首屏约数百 KB），请**整目录上传**，不要删减。
> 3. 三维摇卦模块（three.js）为按需加载，首屏仅约 220KB（gzip）。
> 4. 若走 CDN，请对 `assets/` 设置长缓存、对 `index.html` 设置不缓存（见 `nginx.conf`）。

## 一、本地构建

```bash
npm install
npm run build
```

构建完成后，项目根目录会生成 `dist/` 文件夹，直接部署该目录即可。

---

## 二、腾讯云部署方式（任选其一）

### 方式 1：腾讯云对象存储 COS 静态网站托管（最省钱，按量计费近乎免费）

1. 登录 [腾讯云控制台](https://console.cloud.tencent.com/cos)，新建一个**公有读私有写**的存储桶（地域建议选离用户近的，如广州/上海/北京）。
2. 进入存储桶 → **基础配置** → **静态网站** → 点击开启：
   - 索引文档填：`index.html`
   - 错误文档填：`index.html`
3. 进入 **文件列表**，将本地 `dist/` 目录内的**所有文件和子文件夹**（`index.html`、`assets/`）上传到存储桶根目录。
4. 在「静态网站」页面即可获取访问域名；如需自定义域名，可在 **域名与传输管理** 中绑定已备案域名并开启免费 SSL 证书（HTTPS）。

---

### 方式 2：腾讯云轻量应用服务器 / CVM + Nginx（适合已有云服务器）

1. 在服务器上安装 Nginx 并创建站点目录：

```bash
sudo apt update && sudo apt install -y nginx
sudo mkdir -p /var/www/liuyao-paipan
```

2. 在本地将 `dist/` 上传到服务器（将 `<你的服务器IP>` 替换为实际公网 IP）：

```bash
scp -r dist/* root@<你的服务器IP>:/var/www/liuyao-paipan/
scp deploy/nginx.conf root@<你的服务器IP>:/etc/nginx/sites-available/liuyao-paipan
```

3. 在服务器上启用配置并重载 Nginx：

```bash
sudo ln -sf /etc/nginx/sites-available/liuyao-paipan /etc/nginx/sites-enabled/liuyao-paipan
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

4. 在腾讯云控制台的**防火墙 / 安全组**中放行 `80`（HTTP）和 `443`（HTTPS）端口，浏览器访问 `http://<你的服务器IP>` 即可打开。

---

### 方式 3：腾讯云开发 CloudBase / EdgeOne Pages（支持 CLI 一键部署）

如果你使用腾讯云开发 CloudBase：

```bash
npm install -g @cloudbase/cli
tcb login
tcb hosting deploy ./dist -e <你的环境ID>
```

---

## 三、AI 解卦后端（「解卦」按钮）

「解卦」按钮会把排盘结果和所问之事发给大模型，由大模型写出完整断语。**API 密钥只放在后端**，绝不能写进前端代码。后端在 `server/` 目录，零依赖，Node ≥ 18。

### 1. 准备密钥
复制 `server/.env.example` 为 `server/.env`，填写：
- `LLM_API_KEY`：阿里云百炼（通义千问）的 API Key，在 https://bailian.console.aliyun.com 创建。默认模型 `qwen-plus`；也可换 DeepSeek 等任何兼容 OpenAI 格式的服务，改 `LLM_BASE_URL` 与 `LLM_MODEL` 即可
- `ALLOW_ORIGIN`：前端域名（前后端同域可保持 `*`）
- `RATE_LIMIT_PER_HOUR`：每个 IP 每小时可解卦次数，防止被刷光额度

### 2. 本地调试
```bash
npm run server      # 终端一：启动解卦后端（9000 端口）
npm run dev         # 终端二：启动前端，/api 会自动转发到 9000
```

### 3. 上线（任选其一）

**方式 A：腾讯云 SCF 云函数（Web 函数，按调用计费）**
1. 云函数控制台 → 新建 → 「Web 函数」，运行环境选 Node.js 18 及以上。
2. 上传 `server/` 目录全部文件（含 `scf_bootstrap`，不要上传 `.env`）。
3. 在「环境变量」中填入 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`、`ALLOW_ORIGIN`。
4. 执行超时时间调到 **120 秒**（解卦生成约需 20–60 秒）。
5. 拿到函数访问地址后，前端构建时指定后端地址：
   ```bash
   VITE_JIEGUA_API=https://你的函数地址/api/jiegua npm run build
   ```

**方式 B：与前端同一台云服务器（CVM / 轻量）**
1. 上传 `server/` 到服务器，配置好 `server/.env`，用 pm2 常驻：`pm2 start server/index.mjs --name jiegua`。
2. 在 nginx 中加入反向代理（前端无需改地址，直接 `npm run build`）：
   ```nginx
   location /api/ {
       proxy_pass http://127.0.0.1:9000;
       proxy_buffering off;          # 流式输出，边生成边显示
       proxy_read_timeout 120s;
   }
   ```

---

## 四、注意事项

- 若绑定中国大陆境内域名访问，请先在腾讯云完成 ICP 备案。
- 本网站排盘记录全部保存在用户浏览器本地（`localStorage`），保护用户隐私且零服务器存储成本。
- 所有音效（古琴、磬、木鱼、水声、铜钱声）均由 Web Audio 实时合成，无需上传任何音频文件。微信内置浏览器需用户点击一次（首页「净手焚香」按钮）后才会出声，这是平台限制。
- COS 静态托管若字体加载失败，检查存储桶「跨域访问 CORS」是否允许你的域名 GET 请求。
