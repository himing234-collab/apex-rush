const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),es=require('esbuild')
process.chdir(__dirname)
const [res='960',samples='1',pick='',subdir='proof',rate='30',aa='2',dest='jpg']=process.argv.slice(2)
const W=+res,H=W*9/16
if(!/^[-a-zA-Z0-9_]+$/.test(subdir) || !['jpg','png'].includes(dest))
 throw new Error('Use a simple render folder name and jpg or png output.')
if(![W,+samples,+rate,+aa].every(Number.isInteger)||W<64||W%16||+samples<1||+rate<1||+aa<0)
 throw new Error('Invalid width, samples, frame rate or MSAA.')
if(pick && !/^\d+:\d+$/.test(pick) && !/^\d+(?:\.\d+)?(?:,\d+(?:\.\d+)?)*$/.test(pick))
 throw new Error('Expected frame range or comma-separated times.')
if(pick.includes(':')){
 const [lo,hi]=pick.split(':').map(Number)
 if(lo>=hi||hi>36*rate) throw new Error('Frame range is outside the 36 s timeline.')
}else if(pick && pick.split(',').some(t=>+t>=36)) throw new Error('Time must be under 36 s.')
if(subdir==='final' && (W!==2560 || +samples!==8 || +rate!==60 || +aa!==2 || dest!=='jpg' || (pick && !pick.includes(':'))))
 throw new Error('Use npm run frames for the master, or choose a separate preview folder.')
const folder=path.join(__dirname,'render',subdir)
const three=path.join(__dirname,'node_modules/three/build/three.module.js')
const code=es.buildSync({stdin:{contents:`import {boot} from './movie';window.ready=boot(${W},${H},${+aa}).then(o=>window.film=o)`,resolveDir:__dirname},bundle:true,alias:{three},write:false}).outputFiles[0].text
fs.mkdirSync(folder,{recursive:true})
const paths={'/pan.png':'pan.png','/road.webp':'../game/road.webp','/sky.webp':'../game/sky.webp','/logo.svg':'logo.svg','/inter.woff2':'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','/mono.woff2':'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'}
for(const p of Object.values(paths)) fs.accessSync(p,fs.constants.R_OK)
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<body style="margin:0"><script src="/go.js"></script></body>')}
 if(req.url==='/go.js'){res.setHeader('Content-Type','application/javascript');return res.end(code)}
 if(Object.hasOwn(paths,req.url)){if(req.url.endsWith('svg'))res.setHeader('Content-Type','image/svg+xml');return fs.createReadStream(paths[req.url]).pipe(res)}
 if(/^\/f[0-9.]+$/.test(req.url)&&req.method==='POST'){
  let file=fs.createWriteStream(path.join(folder,req.url.substr(2)+'.'+dest))
  file.on('error',e=>{res.writeHead(500);res.end(e.message)})
  req.pipe(file);file.on('finish',()=>res.end('OK'));return
 }
 res.end('')
})
// The first fade is small even at full resolution. Check its JPEG end marker.
function complete(filename){
 if(!fs.existsSync(filename)||dest!=='jpg')return false
 const size=fs.statSync(filename).size
 if(size<4)return false
 const fd=fs.openSync(filename,'r'),eof=Buffer.alloc(2)
 try{fs.readSync(fd,eof,0,2,size-2);return eof.readUInt16BE()===0xffd9}
 finally{fs.closeSync(fd)}
}
async function run(){
 await new Promise(done=>server.listen(0,'127.0.0.1',done))
 const browser=await chromium.launch({...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} :
    {channel:process.env.CHROME_CHANNEL || 'chrome'}),args:['--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-renderer-backgrounding','--disable-background-timer-throttling']})
 try{
 const page=await browser.newPage({viewport:{width:W,height:H}})
 page.on('pageerror',e=>console.error(e));page.on('console',m=>console.log(m.text().slice(0,3500)))
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.evaluate(async()=>{await ready;const gl=film.renderer.getContext();const info=gl.getExtension('WEBGL_debug_renderer_info');console.log(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER))})
 let shots=[]
 if(!pick||pick.includes(':')){
   const [l,h]=pick?pick.split(':').map(Number):[0,36*rate]
   for(let j=l;j<h;j++){
    const label=String(j).padStart(5,'0')
    if(!complete(path.join(folder,label+'.'+dest)))shots.push([j/rate,label])
   }
 }else shots=pick.split(',').map(s=>[+s,s])
 const start=performance.now()
 for(let k=0;k<shots.length;k+=160){
 if(k>0){await page.reload();await page.evaluate(async()=>{await ready;return true})}
 await page.evaluate(async({shots,samples,rate,dest})=>{
  const start=performance.now(),queue=[]
  for(let j=0;j<shots.length;j++){
   const [time,label]=shots[j]
   const c=film.frame(time,+samples,+rate)
   let save=new Promise((ok,fail)=>c.toBlob(blob=>blob?ok(blob):fail(Error('WebGL failure')),dest==='png'?'image/png':'image/jpeg',.98)).then(blob=>blob.arrayBuffer()).then(bytes=>fetch('/f'+label,{method:'POST',body:bytes})).then(async r=>{if(!r.ok)throw new Error(await r.text());return r.text()})
   queue.push(save)
   if(queue.length>=4)await queue.shift()
   if(j%60===59)console.log(label,'elapsed',((performance.now()-start)/1000).toFixed(1),'s')
  }
  await Promise.all(queue)
 },{shots:shots.slice(k,k+160),samples,rate,dest})
 }
 console.log('total frames',shots.length,((performance.now()-start)*.001).toFixed(2),'s')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
