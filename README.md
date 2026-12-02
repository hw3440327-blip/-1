# HWH 编辑式作品集

胡伟昊（HWH）的编辑式长滚作品集站点。版式和动效按 Two26 的方法来做，识别、文案、色彩和控件都用 HWH 自己的。作品图目前是按「插画 / 品牌提案 / 海报」三类留好的占位，收到原作后再替换。

线上站点：https://hwh-portfolio.vercel.app/

## 本地打开

需要一个本地静态服务器（直接用 `file://` 打开时，部分字体与模块可能不完整）。在仓库根目录运行：

```bash
python3 -m http.server 4173
```

然后在本机浏览器打开 http://127.0.0.1:4173/ （仅限本机预览）。

也可使用：`npx serve .` 或任何静态托管。

## 目录

- `index.html` 首页
- `work.html` 作品索引
- `about.html` 关于
- `work/*.html` 案例页（顶栏为返回作品 + 联系）
- `css/` `js/` 自己写的样式与脚本
- `vendor/` 正版可用的 GSAP 3.15.1（核心、ScrollTrigger、SplitText、DrawSVG）和 Lenis 1.1.20
- `fonts/` Clash Display、Satoshi、Noto Sans SC（见 `fonts/LICENSE.txt`）
- `assets/placeholders/` 占位图，不是完成稿

联系层只留结构，没有编造邮箱或社交账号。
