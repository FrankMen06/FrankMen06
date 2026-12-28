// Ejecutá "node actividad.mjs" con Node 20 o superior para renovar la actividad pública.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'

const root = fileURLToPath(new URL('./', import.meta.url))
const url = 'https://github.com/users/FrankMen06/contributions'
async function download() {
  const response = await fetch(url, { headers: { 'Accept-Language': 'en-US' }, redirect: 'error' })
  if (!response.ok) throw Error('GitHub HTTP ' + response.status)
  return response.text()
}
const html = process.argv[2] ? await readFile(process.argv[2], 'utf8') : await download()
const attr = (tag, key) => tag.match(new RegExp('\\s' + key + '="([^"]+)"'))?.[1]
const counts = new Map()
for (const [,tag,number] of html.matchAll(/<tool-tip\b([^>]*)>\s*(No|[\d,]+) contributions? on /gi)) {
  counts.set(attr(tag, 'for'), number === 'No' ? 0 : Number(number.replaceAll(',', '')))
}
const days = []
for (const [tag] of html.matchAll(/<td\b[^>]*data-date="[\d-]+"[^>]*>/g)) {
  const date = attr(tag, 'data-date')
  const count = counts.get(attr(tag, 'id'))
  const level = Number(attr(tag,'data-level'))
  assert.ok(Number.isSafeInteger(count) && count >= 0 && level >= 0 && level <= 4 && (count > 0) === (level > 0), 'Revisá los datos del calendario')
  days.push({date, count, level})
}
days.sort((a,b) => a.date.localeCompare(b.date))
assert.ok(days.length >= 360 && days.length <= 374, 'Faltan datos del calendario público')
const heading=html.match(/([\d,]+)\s+contributions?\s+in the last year/i)
const offset = new Date(days[0].date).getUTCDay()
let total = 0, active = 0, streak = 0, best = 0
days.forEach((day,i) => {
  if (i) assert.equal(Date.parse(day.date) - Date.parse(days[i-1].date),86400000)
  day.x = Math.floor((i+offset)/7)
  day.y = (i+offset)%7
  total += day.count
  if (day.count) active++
  streak = day.count ? streak+1 : 0
  best = Math.max(streak,best)
})
if (heading) assert.equal(total, Number(heading[1].replaceAll(',','')))
const months = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ')
const fmt = date => Number(date.slice(8))+' '+months[Number(date.slice(5,7))-1]+' '+date.slice(0,4)
const dates = fmt(days[0].date) + ' – ' + fmt(days.at(-1).date)
const summary = total+' contribuciones · '+active+' días activos · Racha más larga de '+best+(best===1?' día':' días')
console.log(dates, summary)
const cols = days.at(-1).x + 1
const path = [[-8,0]]
function goTo(x,y) {
  let [a,b] = path.at(-1)
  while (a !== x) { a += Math.sign(x-a); path.push([a,b]) }
  while (b !== y) { b += Math.sign(y-b); path.push([a,b]) }
}
// Cada columna se visita de arriba abajo o al revés. Nunca retrocede sobre su cuerpo.
for (let x=0; x<cols; x++) {
  const ys = days.filter(d=> d.x===x && d.count).map(d=>d.y)
  // Las curvas por las semanas vacías y el barrido de las activas evitan retrocesos.
  const from = path.at(-1)[1]
  const wave = Math.round(3 + 2.65 * Math.sin(x * Math.PI / 7))
  goTo(x,ys.length || days.some(d => d.x === x+1 && d.count) ? (from >= 3 ? 0 : 6) : wave)
}
goTo(cols+10,path.at(-1)[1])
const width = cols*18 + 66
const px=x=>33+18*x
const py=y=>161+18*y
const palette=['#283250','#30577c','#258a9b','#3bcab2','#a0f9d8']
const sec = Math.max(15, Math.round(path.length * .087 + 3))
const pct = i => (2+81*i/(path.length-1)).toFixed(3)+'%'
let fades = '',frames = '',cells='',food='',labels=''
const xy = (x,y) => 'x="'+px(x)+'" y="'+py(y)+'"'
path.forEach(([x,y],i)=>{ frames+=pct(i)+'{transform:translate('+px(x)+'px,'+py(y)+'px)}' })
for (const day of days) {
  const tile = '<rect '+xy(day.x,day.y)+' width="14" height="14" rx="3" '
  cells += tile+'fill="'+palette[0]+'"/>'
  if (!day.count) continue
  const eat = path.findIndex(([x,y])=>day.x===x && day.y===y)
  assert.notEqual(eat,-1)
  fades += '@keyframes eat'+eat+'{0%,'+pct(eat)+'{opacity:1}'+(parseFloat(pct(eat))+.08)+'%,88%{opacity:0}95%,100%{opacity:1}}'
  food += tile+'class="food" style="--event:eat'+eat+'" fill="'+palette[day.level]+'"/>'
}
let lastX = -4
for (const day of days) {
  if (!day.date.endsWith('-01') || day.x-lastX < 3 || day.x>cols-2) continue
  labels += '<text x="'+px(day.x)+'" y="146">'+months[Number(day.date.slice(5,7))-1]+'</text>'
  lastX=day.x
}
const body = []
for(let i=7;i>=0;i--){
  const size = 18 - i*1.1, edge=(14-size)/2
  body.push('<g class="snake" style="animation-delay:'+(sec*.81*i/(path.length-1)).toFixed(4)+'s"><rect x="'+edge+'" y="'+edge+'" width="'+size+'" height="'+size+'" rx="5" fill="'+(i===0?'#fff1b3':i<3?'#ffb798':i<5?'#ff91b3':'#b59aff')+'"/>'+(i===0?'<path d="M4 4v3m6-3v3" stroke="#191932" stroke-width="2.4" stroke-linecap="round"/>':'')+'</g>')
}
const tiles = [[total,'Contribuciones','#96f2d7'],[active,'Días activos','#d4bfff'],[best,'Mejor racha en días','#ffbd9b']].map(([n,name,c],i)=>{
  const mid = Math.round(width*(1+2*i)/6)
  return '<g text-anchor="middle"><text x="'+mid+'" y="57" font-size="52" font-weight="700" fill="'+c+'">'+n+'</text><text x="'+mid+'" y="91" font-size="28" fill="#ecedfe">'+name+'</text></g>'
}).join('')
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="325" viewBox="0 0 '+width+' 325" font-family="Segoe UI,Arial,sans-serif"><title>'+summary+' · '+dates+'</title>'+
  '<defs><clipPath id="grid"><rect x="24" y="153" width="'+(width-48)+'" height="140"/></clipPath></defs>'+
  '<style>.snake{display:none}.snake{display:block;transform:translate(-150px,0);animation:walk '+sec+'s linear infinite}.food{animation-name:var(--event);animation-duration:'+sec+'s;animation-iteration-count:infinite}@keyframes walk{'+frames+'100%{transform:translate(1250px,0)}}'+fades+'</style>'+
  '<rect width="100%" height="100%" rx="20" fill="#121a30"/>'+tiles+
  '<path d="M34 113H'+(width-34)+'" stroke="#34415d"/><g font-size="19" fill="#b7bddb">'+labels+'</g>'+
  '<g clip-path="url(#grid)">'+cells+food+body.join('')+'</g>'+
  '<text x="33" y="308" fill="#c9cee7" font-size="21">'+dates+'</text>'+
  palette.map((color,i)=>'<rect width="13" height="13" rx="3" x="'+(width-122+i*18)+'" y="295" fill="'+color+'"/>').join('')+'</svg>'
const readme=await readFile(root+'README.md','utf8')
const region=/<!-- actividad -->[\s\S]*?<!-- \/actividad -->/
assert.match(readme,region)
const block='<!-- actividad -->\n<a href="https://github.com/FrankMen06?tab=overview"><picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/actividad-fija.svg"><img width="100%" alt="Actividad de FrankMen06. '+summary+'." src="assets/actividad.svg"></picture></a>\n\n<details>\n<summary>Estadísticas en texto</summary>\n\n'+dates+'  \n'+summary+'\n\n</details>\n<!-- /actividad -->'
await writeFile(root+'assets/actividad.svg',svg)
await writeFile(root+'assets/actividad-fija.svg',svg.replace(/<style>.*?<\/style>/,'<style>.snake{display:none}</style>'))
await writeFile(root+'README.md',readme.replace(region,block))
console.log('Recorrido verificado en '+active+' días con actividad. Ciclo de '+sec+' segundos.')
