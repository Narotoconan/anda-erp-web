# 本地字体维护

应用直接使用已提交的 WOFF2 和 [faces.css](../../apps/web-antdv-next/src/assets/fonts/faces.css)。日常开发和构建无需安装字体工具或联网取字体。

## 来源与许可

两款字体及本项目的子集均按 SIL OFL 1.1 分发。发布时保留 [Inter 许可](../../apps/web-antdv-next/public/fonts/Inter-OFL.txt)和[思源黑体许可](../../apps/web-antdv-next/public/fonts/SourceHanSansCN-OFL.txt)，构建产物中位于 `fonts/`。Adobe 保留名称 Source，分包字体的内部名称和 CSS 名称使用 Anda Han CN。

| 官方源文件 | 本地处理 |
| --- | --- |
| [Inter 4.1 · InterVariable.woff2](https://github.com/rsms/inter/raw/v4.1/docs/font-files/InterVariable.woff2) | 保留拉丁字母、标点、货币、等宽数字特性、光学尺寸与 100–900 字重。全角人民币符号使用同一货币字形 |
| [Source Han Sans 2.005R · SourceHanSansCN-VF.ttf](https://github.com/adobe-fonts/source-han-sans/raw/2.005R/Variable/TTF/Subset/SourceHanSansCN-VF.ttf) | 保留 250–900 字重。扣除由 Inter 渲染的码位后，简体中文源字体的其余码位全部分包 |

## 重新分包

使用 Python 3.12。将上表两个官方文件按原名放入临时目录，从仓库根目录运行以下命令，最后一个参数为该目录的路径。

```sh
uv run --no-project --python 3.12 --with fonttools==4.69.1 --with brotli==1.2.0 --with jieba==0.42.1 scripts/fonts/subset.py <字体源文件目录>
```

[脚本](subset.py)校验源文件 SHA-256。首包优先收录项目和框架中文文案、业务用字、常见姓名、中文标点，再按 jieba 内置词典中的词频累计字频，补足 1,100 个码位。其后 4,800 个高频字按每包 120 个分组，余下码位排序后每包最多 128 个，限制单个生僻字触发的下载量。所有分包通过 `unicode-range` 按需加载，使用 `font-display: swap`。不要预加载所有字包。

更新版本时同步核对源文件哈希、命名限制、许可证、生成目录和分包数量。检查没有遗留未被清单引用的旧包。提交生成的 CSS 和 WOFF2。

## 生产验证

1. 在根目录执行 `pnpm --filter @vben/web-antdv-next build`。使用[部署配置](../deploy/nginx.conf)或等效静态服务提供 dist。Vite 给字体文件名添加内容哈希。仅对带哈希的 WOFF2 设置一年强缓存，其他服务器需配置相同规则。
2. 清空测试浏览器缓存，分别冷启动登录页和带有典型数据的列表页。在 Network 的 Font 分类核对同源请求与传输量，目标约 500 KB。普通刷新时应复用缓存。大量不同的姓名、地名可能增加按需下载量。
3. 在 Chrome 的 Rendered Fonts 检查中文、英文和数字。追加“龘焱镕堃鑫麤鱻”，确认只取用匹配的分包。检查源字体以外的字符与禁用字体请求时的系统回退，具体字形覆盖依赖设备。检查图标、明暗主题以及等长数字串的宽度与右边界。
