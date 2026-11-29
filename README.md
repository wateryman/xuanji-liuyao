# 玄机六爻

沉浸式六爻起卦与京房纳甲排盘。从净手、焚香、陈事到摇卦、成卦，一路走完完整的仪轨，最后展卷观象，还可以请大模型「解卦」。

- 前端：React 18 + Vite + TypeScript，three.js 摇钱场景，Canvas 水波、香烟与夜空，Web Audio 合成古琴、磬与环境音
- 排盘：lunar-javascript 推四柱、节气、月相；纳甲、六亲、六神、世应、伏神、神煞、旬空
- 解卦：`server/` 下的零依赖 Node 后端，默认接阿里云百炼 · 通义千问（也兼容 DeepSeek 等 OpenAI 格式接口）

## 本地运行

```bash
npm install
npm run dev            # 前端 http://localhost:5173

# 解卦后端（可选）
cp server/.env.example server/.env   # 填入百炼 API Key（LLM_API_KEY）
npm run server         # http://127.0.0.1:9000，dev 服务器已代理 /api
```

## 测试与构建

```bash
npm test
npm run build          # 产物在 dist/
```

## 部署

腾讯云部署步骤（静态托管 / CVM + nginx / 云函数后端）见 [deploy/TENCENT_CLOUD_DEPLOY.md](deploy/TENCENT_CLOUD_DEPLOY.md)。

> 大模型密钥只放在后端的 `server/.env`，该文件已被 git 忽略，切勿提交。
