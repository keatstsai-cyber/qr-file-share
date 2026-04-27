# Keats 文件分享站

> 基于 Electron + Express 的 Windows 桌面端文件分享工具。上传文件后自动生成下载链接和二维码，扫码即可下载。

## 功能

- **文件上传** — 支持点击选择或拖拽上传，支持文档、图片、表格、压缩包等常见格式
- **二维码分享** — 每个文件自动生成二维码，扫码直达下载
- **下载链接** — 复制链接即可分享，局域网内可直接访问
- **文件管理** — 列出已上传文件，支持删除
- **基础下载地址** — 支持自定义，可用局域网 IP、Cloudflare Tunnel、ngrok 等公网地址
- **Cloudflare Tunnel 集成** — 一键启动公网隧道，无需公网 IP
- **运行日志** — 查看上传、网络、服务运行情况

## 技术栈

| 层       | 技术                      |
| -------- | ------------------------- |
| 桌面端   | Electron                  |
| 后端服务 | Node.js + Express         |
| 文件上传 | multer                    |
| 二维码   | qrcode npm 包             |
| 打包     | electron-builder          |
| 输出     | Windows 安装包 (NSIS)     |

## 目录结构

```
qr-file-share/
  main.js                 # Electron 主进程
  server.js               # Express 服务端
  preload.js              # 预加载脚本（暴露 IPC 到渲染进程）
  logger.js               # 日志模块
  renderer/
    index.html            # 界面
    style.css             # 样式
    app.js                # 前端逻辑
  uploads/                # 上传文件存储目录
  data/
    files.json            # 文件元数据
    config.json           # 配置数据
    logs.json             # 日志文件
  assets/                 # 构建资源
```

## 快速开始

### 安装依赖

```bash
npm install
```

> 注意：由于 `electron` 包体积较大，安装过程可能需要较长时间。建议保持网络通畅。

### 开发模式

```bash
npm run dev
```

启动后会自动打开桌面窗口，本地 HTTP 服务运行在 `http://127.0.0.1:8000`。

## 打包构建

```bash
npm run build
```

构建产物输出至 `../02_outputs/dist/`：

```
02_outputs/dist/
  Keats的文件分享站 Setup X.X.X.exe   # 安装包
  win-unpacked/                        # 免安装版目录
```

## 使用说明

### 同一 Wi-Fi 下分享

1. 启动软件
2. 上传文件
3. 将生成的下载链接或二维码分享给同一局域网内的设备
4. 其他设备使用浏览器打开链接即可下载

### 不同网络下分享

#### Cloudflare Tunnel（推荐）

1. 下载 [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
2. 在软件设置中指定 `cloudflared.exe` 路径，或确保已在 `PATH` 中
3. 点击 **一键启动 Cloudflare**
4. 等待公网地址生成，后续二维码和下载链接会自动使用该地址

#### ngrok

```bash
ngrok http 8000
```

将生成的 ngrok 地址填入软件中的 **基础下载地址** 输入框即可。

## 配置说明

配置项在软件界面的 **管理设置** 页面中完成：

| 配置项           | 说明                         |
| ---------------- | ---------------------------- |
| 基础下载地址     | 自定义下载链接基础 URL       |
| 默认端口         | 本地服务端口（默认 8000）    |
| 上传大小限制     | 单个文件最大上传体积         |
| 允许的文件类型   | 限制可上传的文件扩展名       |
| cloudflared 路径 | Cloudflare Tunnel 可执行文件 |
| 自动启动公网分享 | 软件启动时自动创建 Tunnel    |
| 下载链接有效期   | 链接长期有效或设置自动清理   |
| 上传目录         | 文件实际存储位置（可更改）   |

## 安全

- 文件名经过安全处理，避免路径穿越攻击
- 下载链接使用随机 ID，不直接暴露原始文件名
- 文件删除时校验路径合法性
- 默认禁用 `.exe`、`.msi`、`.bat` 等高风险扩展名
- 上传大小默认限制 100MB

## 开源协议

[MIT](LICENSE)
