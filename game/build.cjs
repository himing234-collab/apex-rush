const fs=require('fs'),es=require('esbuild')
const read=n=>fs.readFileSync(n,'utf8')
const inline=(n,mime)=>'data:'+mime+';base64,'+fs.readFileSync(n).toString('base64')
const font='node_modules/@fontsource-variable/inter'
const mono='node_modules/@fontsource/jetbrains-mono'
const css=(read('style.css')+'\n'+read('hud.css')+'\n'+read('pro.css')).replace('__hero__',inline('hero.webp','image/webp')).replace('__inter__',inline(font+'/files/inter-latin-wght-normal.woff2','font/woff2')).replace('__jet__',inline(mono+'/files/jetbrains-mono-latin-700-normal.woff2','font/woff2'))
let js=es.buildSync({entryPoints:['main.js'],minify:true,loader:{'.webp':'dataurl'},target:'es2021',legalComments:'inline',bundle:true,write:false}).outputFiles[0].text
let legal=['node_modules/three/LICENSE',font+'/LICENSE',mono+'/LICENSE'].map(read).join('\n')
let html=read('layout.html').replace('/*style*/',()=>css).replace('/*bundle*/',()=>js.replaceAll('</script>','<\\/script>')).replace('</html>','<!--\n'+legal+'\n-->\n</html>')
fs.writeFileSync('APEX-RUSH-2.1.html',html)
console.log('offline build',html.length)
