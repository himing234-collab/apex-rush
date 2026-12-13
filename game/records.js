import {disciplines,races,Track,rushClock,elevation} from './race.js'
import {award,trialGoal} from './trial.js'
import bay from './bay.webp'
import span from './span.webp'
import night from './night.webp'
const images=[bay,span,night]
const medals=['未获奖牌','铜牌','银牌','金牌']
const key='apex-times21'
export const pad=n=>String(n).padStart(2,'0')
export function stamp(t){
 const cs=Math.round(t*100)
 return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100)
}
export function delta(s){return (s>0?'+':s<0?'−':'±')+Math.abs(s).toFixed(2)+' s'}
let book={}
try{book=JSON.parse(localStorage.getItem(key))||{}}catch{}
export function record(m,id){return book[m+'-'+id]||{best:0,medal:0,high:0,count:0}}
export function register(r,run){
 const prev=record(r.mode,r.track.id),rank=award(r)
 if(r.timedOut)return {prev,rank}
 const pb=!prev.best||r.time<prev.best
 const stats={best:pb?r.time:prev.best,splits:pb?r.splits:prev.splits,medal:Math.max(rank,prev.medal),count:prev.count+1,high:Math.max(r.score,prev.high),
 spare:Math.max(r.remaining,prev.spare||0)}
 book[r.mode+'-'+r.track.id]=stats
 let error=false
 try{
  if(r.mode===1&&pb&&run?.valid)localStorage.setItem('apex-trace21-'+r.track.id,JSON.stringify(run.data))
  localStorage.setItem(key,JSON.stringify(book))
 }catch{error=true}
 return {prev,rank,pb,error}
}
export function medal(i,unearned='尚未完赛'){
 return '<span class="medal level'+i+'">'+(i?'<i></i>'+medals[i]:unearned)+'</span>'
}
export function goal(m,id){
 if(m===0)return '冠军获金牌'
 if(m===1)return '金牌 ≤ '+stamp(trialGoal(new Track(id)))
 const [start,extra]=rushClock[id]
 return '起步 '+start+' s　过门 +'+extra+' s'
}
function profile(r,k){
 const heights=r.heights.map(p=>p[1]),low=Math.min(...heights),range=Math.max(...heights)-low
 const path=Array.from({length:121},(_,j)=>j*2+','+(38-34*(elevation(r,j*r.len/120)-low)/62).toFixed(1)).join(' ')
 const accent=['#ffb150','#7adaff','#fd77ba'][k]
 return '<div class="profile" style="color:'+accent+'"><div>'+r.feature+'<small>高差 '+range+' m</small></div>'+
 '<svg viewBox="0 0 240 41" aria-hidden="true" preserveAspectRatio="none"><path d="M0,38H240 M80,4V39 M160,4V39" stroke="#ffffff25" fill="none"/><polygon fill="currentColor" opacity=".15" points="0,40 '+path+' 240,40"/><polyline stroke="currentColor" stroke-width="1.8" fill="none" points="'+path+'"/></svg></div>'
}
export function grid(m,id){
 const desc=disciplines[m]
 return '<div class="kicker">'+desc.label+'</div><h1>选择赛道</h1>'+
  '<div class="cardset">'+races.map((track,k)=>{
   let stats=record(m,k)
   return '<button class="routecard '+(k===id?'chosen':'')+'" data-action="select" data-i="'+k+'">'+
   '<div class="panorama"><img src="'+images[k]+'" alt=""><small>0'+(k+1)+'</small></div>'+
   '<div class="cd"><span class="rline">'+track.eng+'</span><h2>'+track.name+'</h2><div class="cdmeta">'+(track.len/1000).toFixed(1)+' KM　/　'+track.ease+'</div>'+
   profile(track,k)+'<div class="cdstat">'+medal(stats.medal,stats.count?'已完赛':'暂无纪录')+'<b>'+(stats.best?stamp(stats.best):'—')+'</b></div>'+
   '<div class="cdtarget">'+goal(m,k)+'</div></div></button>'
  }).join('')+'</div><p>'+desc.desc+(m===2?' 剩余 8 秒夺金，3 秒获银。':'')+'</p>'
}
export function splits(r,prev){
 let result=''
 for(let i=0;i<r.splits.length;i++){
  let sec=r.splits[i]-(r.splits[i-1]||0)
  let old=prev.splits?prev.splits[i]-(prev.splits[i-1]||0):0
  result+='<div><small>S'+(i+1)+'</small><b>'+sec.toFixed(2)+' s</b><em class="'+(old&&sec>old?'plus':'minus')+'">'+(old?delta(sec-old):'首次完赛')+'</em></div>'
 }
 return '<div class="timesplit">'+result+'</div>'
}
