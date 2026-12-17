const fs=require('fs'),es=require('esbuild')
const pages=process.argv.includes('--pages')
const read=n=>fs.readFileSync(n,'utf8')
const inline=(n,mime)=>'data:'+mime+';base64,'+fs.readFileSync(n).toString('base64')
const font='node_modules/@fontsource-variable/inter'
const mono='node_modules/@fontsource/jetbrains-mono'
const css=(read('style.css')+'\n'+read('hud.css')+'\n'+read('pro.css')+'\n'+read('roam.css')+read('gravity.css')).replace('__hero__',inline('hero.webp','image/webp')).replace('__inter__',inline(font+'/files/inter-latin-wght-normal.woff2','font/woff2')).replace('__jet__',inline(mono+'/files/jetbrains-mono-latin-700-normal.woff2','font/woff2'))
let js=es.buildSync({entryPoints:['main.js'],define:{WEB_BUILD:String(pages)},minify:true,loader:{'.webp':'dataurl'},target:'es2021',legalComments:'inline',bundle:true,write:false}).outputFiles[0].text
let legal=['node_modules/three/LICENSE',font+'/LICENSE',mono+'/LICENSE'].map(read).join('\n')
let html=read('layout.html').replace('<!--roam-->',()=>read('roamUI.html')).replace('/*style*/',()=>css).replace('/*bundle*/',()=>js.replaceAll('</script>','<\\/script>')).replace('</html>','<!--\n'+legal+'\n-->\n</html>')
if (pages) {
 require('child_process').execFileSync(process.execPath,['build.cjs'])
 fs.copyFileSync('APEX-RUSH-3.4.html','../docs/APEX-RUSH-3.4.html')
 html=html.replace('</head>',()=>read('pages/head.html')+'</head>')
 html=html.replace('<div class="tools"><button data-action="gravity"',()=>'<div class="tools"><a class="trailerLink" href="./trailers.html">▶ 宣传片</a><button data-action="gravity"')
 html=html.replace('</head>',()=>'<style>.trailerLink{display:inline-flex;align-items:center;justify-content:center;padding:.55em .95em;color:#ffdc68;background:#0b1528dd;border:1px solid #ffdc68;border-radius:4px;font-weight:800;text-decoration:none;white-space:nowrap}.trailerLink:hover{background:#ffdc68;color:#071222}@media(max-width:650px){.trailerLink{font-size:12px;padding:.5em}}</style></head>')
}
const destination=pages?'../docs/index.html':'APEX-RUSH-3.4.html'
fs.writeFileSync(destination,html)
console.log(destination,Buffer.byteLength(html),'bytes')
