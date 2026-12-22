import {dailyChannel} from '../guild.mjs'
import {env,sendEmbed,sources} from '../shared.mjs'
const jst = t => new Date(+new Date(t)+32400000).toISOString().slice(0,16).replace('T',' ')
const num = n => n.toLocaleString('ja-JP')
const delta = n => (n>0?'+':'')+num(n)
const title = p => String(p.title||p.key||'タイトルなし').replace(/[\r\n]+/g,' ').replace(/([*_~|`])/g,'\\$1').slice(0,400)
const label = {views:'閲覧',like:'いいね',likes:'いいね',updated:'更新',added:'追加',removed:'掲載終了',deleted:'削除'}
function change(key,before,after){
  return (label[key]||key)+' '+num(before)+'→'+num(after)+' ('+delta(after-before)+')'
}
export function report({today,yesterday,logs}, date) {
  const old=new Map(yesterday.posts.map(p=>[p.key,p]))
  const added=[], changed=[]
  for(const p of today.posts){
    const q=old.get(p.key)
    old.delete(p.key)
    if(!q){
      added.push('**'+title(p)+'**\n閲覧 '+num(p.views)+'　いいね '+num(p.like))
      continue
    }
    const metrics=['views','like'].filter(k=>p[k]!==q[k]).map(k=>change(k,q[k],p[k]))
    if(metrics.length) changed.push({gain:p.views-q.views,line:'**'+title(p)+'**\n'+metrics.join('　')})
  }
  changed.sort((a,b)=>b.gain-a.gain)
  const events=logs.logs.filter(l=>jst(l.timestamp).startsWith(date))
    .sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))
    .map(l=>{
      const details=(l.changes||[]).map(c=>typeof c.before==='number'&&typeof c.after==='number'
        ?change(c.type,c.before,c.after):[c.type,c.before,'→',c.after].join(' '))
      return '**'+jst(l.timestamp).slice(11)+'　'+(label[l.event]||l.event)+'**　'+title(l)+(details.length?'\n'+details.join('　'):'')
    })
  const total=(feed,key)=>feed.posts.reduce((s,p)=>s+p[key],0)
  const fields=[['📚 掲載数',today.posts.length,yesterday.posts.length],
    ['👁 総閲覧',total(today,'views'),total(yesterday,'views')],
    ['❤️ いいね',total(today,'like'),total(yesterday,'like')]]
    .map(([name,n,prev])=>({name,value:'**'+num(n)+'** ('+delta(n-prev)+')',inline:true}))
  const pages=[]
  let page='**更新 '+changed.length+'件　追加 '+added.length+'件　掲載終了 '+old.size+'件**\n'
  if(changed.length) page+='閲覧の増加順に表示しています。\n'
  function section(name,rows){
    if(!rows.length) return
    const heading='\n**'+name+'  ·  '+rows.length+'件**\n'
    let first=true
    for(const row of rows){
      const block=row.slice(0,3400)+'\n\n'
      if(page.length+heading.length+block.length>3800){
        pages.push(page.trimEnd())
        page=''
        first=true
      }
      if(first) page+=heading
      page+=block
      first=false
    }
  }
  section('📈 投稿別の変化',changed.map(p=>p.line))
  section('🆕 新着',added)
  section('掲載終了',[...old.values()].map(title))
  section('🕒 今日のログ',events)
  if(!events.length) page+='\n今日のログはまだありません。'
  pages.push(page.trimEnd())
  return pages.map((description,i)=>({
    title:date+'  ┃  ちゃんプロ日報',color:0x3869db,description,
    ...(i===0?{fields}:{}),
    footer:{text:'比較期間（JST） '+jst(yesterday.last_updated)+' → '+jst(today.last_updated)+'   •   '+(i+1)+' / '+pages.length}
  }))
}
export default async function daily(req,res) {
  if (!env.CRON_SECRET) {
    console.error('Daily report: CRON_SECRET missing')
    return res.status(503).end()
  }
  if (req.method!=='GET' || req.headers.authorization!=='Bearer '+env.CRON_SECRET) return res.status(401).end()
  if (!env.DISCORD_TOKEN)
    return res.status(500).end()
  const date=jst(Date.now()).slice(0,10)
  const channel=await dailyChannel()
  const pages=report(await sources(),date)
  for (const [i,embed] of pages.entries())
    await sendEmbed(channel,embed,'daily-'+date+'-'+i)
  console.info('Daily report delivered',date,pages.length,'pages')
  res.status(200).json({pages:pages.length})
}
