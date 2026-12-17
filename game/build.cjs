const fs=require('fs'),es=require('esbuild')
const pages=process.argv.includes('--pages')
const read=n=>fs.readFileSync(n,'utf8')
const inline=(n,mime)=>'data:'+mime+';base64,'+fs.readFileSync(n).toString('base64')
const font='node_modules/@fontsource-variable/inter'
const mono='node_modules/@fontsource/jetbrains-mono'
const css=(read('style.css')+'\n'+read('hud.css')+'\n'+read('pro.css')+'\n'+read('roam.css')+read('gravity.css')).replace('__hero__',inline('hero.webp','image/webp')).replace('__inter__',inline(font+'/files/inter-latin-wght-normal.woff2','font/woff2')).replace('__jet__',inline(mono+'/files/jetbrains-mono-latin-700-normal.woff2','font/woff2'))
let js=es.buildSync({entryPoints:['main.js'],define:{WITH_TRAILER:String(pages)},minify:true,loader:{'.webp':'dataurl'},target:'es2021',legalComments:'inline',bundle:true,write:false}).outputFiles[0].text
let legal=['node_modules/three/LICENSE',font+'/LICENSE',mono+'/LICENSE'].map(read).join('\n')
let html=read('layout.html').replace('<!--roam-->',()=>read('roamUI.html')).replace('/*style*/',()=>css).replace('/*bundle*/',()=>js.replaceAll('</script>','<\\/script>')).replace('</html>','<!--\n'+legal+'\n-->\n</html>')
if (pages) {
 require('child_process').execFileSync(process.execPath,['build.cjs'])
 fs.copyFileSync('APEX-RUSH-3.4.html','../docs/APEX-RUSH-3.4.html')
 for (const f of ['assets/mark.svg','assets/poster.jpg','assets/social.jpg','media/gravity.mp4','media/gravity-mobile.mp4','media/storm.mp4','media/storm-mobile.mp4','assets/gravity.jpg','assets/storm.jpg']) {
  if (!fs.existsSync('../docs/'+f)) throw new Error('Missing public asset: '+f)
 }
 html=html.replace('</head>',()=>read('pages/head.html')+'<style>'+read('pages/player.css')+'</style></head>')
          .replace('<div class="tools">',()=>'<div class="tools">'+read('pages/button.html'))
          .replace('<script>',()=>read('pages/cinema.html')+'<script>')
}
const destination=pages?'../docs/index.html':'APEX-RUSH-3.4.html'
fs.writeFileSync(destination,html)
console.log(destination,Buffer.byteLength(html),'bytes')
