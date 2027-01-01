/** Generate a self-contained GitHub Pages document and offline download. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=await build({
  entryPoints:['web/demo.jsx'],bundle:true,minify:true,write:false,loader:{'.css':'text'},
  define:{'process.env.NODE_ENV':'"production"'},target:'es2022',
})
const code=outputFiles[0].text.replaceAll('</script','<\\/script')
const notices=['LICENSE','NOTICE','docs/PSTACK-LICENSE','docs/PSTACK-NOTICE','lib/lucide-LICENSE',...['react','react-dom','scheduler'].map(n=>'node_modules/'+n+'/LICENSE')]
  .map(f=>f+'\n'+readFileSync(f,'utf8')).join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')
const repo='https://github.com/CarryChang/dsh-agency-teams'
writeFileSync('docs/index.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="在浏览器中试用 DSH 专家团队。组合 357 位专家，编排原生 Skill 和工作流，查看阶段与验收。">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>DSH 专家团队 · 交互演示</title>
<style>
:root{font:14px system-ui,sans-serif;color:#172e33;--dsw-alias-bg-base:white;background:linear-gradient(145deg,#def2ed,#eef1fc) fixed}
body{max-width:1190px;margin:auto;padding:0 2vw}
.top{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 0}
.top b{font-size:16px;margin-right:auto}a{font-weight:600;text-decoration:none;color:#106858}
#root{display:flex;height:min(850px,86dvh);min-height:460px;background:var(--dsw-alias-bg-base);border-radius:20px;overflow:hidden;box-shadow:0 18px 64px #132b4c18}
.license{font-size:12px;margin:18px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;color:#f0f7ff;background:#10191e;--dsw-alias-bg-base:#18252a}a{color:#91e6ce}}
@media(max-width:620px){.top{font-size:12px;gap:10px}.top b{font-size:13px}#root{height:88dvh}}
</style></head>
<body><div class="top"><b>DSH / 专家团队</b><a href="${repo}/blob/main/README.zh-CN.md">安装指南</a><a href="${repo}/releases/latest">下载</a><a href="${repo}">GitHub ↗</a></div>
<div id="root"></div><details class="license"><summary>开源许可与致谢</summary><pre>${notices}</pre></details>
<script>${code}</script></body></html>\n`)
