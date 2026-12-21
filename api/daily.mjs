import {env,sendEmbed,sources} from '../shared.mjs'
const jst = t => new Date(+new Date(t)+32400000).toISOString().slice(0,16).replace('T',' ')
export function report({today,yesterday,logs}, date) {
  const old = new Map(yesterday.posts.map(p=>[p.key,p]))
  const lines = []
  for (const p of today.posts) {
    const q = old.get(p.key)
    old.delete(p.key)
    if (!q) lines.push('追加 '+p.title+' 閲覧 '+p.views+' いいね '+p.like)
    else if (p.views!==q.views || p.like!==q.like)
      lines.push(p.title+' 閲覧 '+q.views+'→'+p.views+' いいね '+q.like+'→'+p.like)
  }
  for (const p of old.values()) lines.push('掲載終了 '+p.title)
  const events = logs.logs.filter(l=>jst(l.timestamp).startsWith(date)).map(l=>
    [jst(l.timestamp).slice(11),l.event,l.title || l.key,...(l.changes||[]).map(c=>c.type+' '+c.before+'→'+c.after)].join(' '))
  const pages = []
  let page = ''
  for (const line of ['**比較元 → 最新（JST）**',jst(yesterday.last_updated)+' → '+jst(today.last_updated),
    '**投稿の差分（'+lines.length+'件）**',...lines,'**本日のログ（'+events.length+'件）**',...events]) {
    if (page.length+line.length>3900) {pages.push(page); page=''}
    page+=line.slice(0,3900)+'\n'
  }
  return [...pages,page].map((description,i)=>({title:date+' ちゃんプロ日報 '+(i+1)+'/'+(pages.length+1),description,color:0x287bb5}))
}
export default async function daily(req,res) {
  if (req.method!=='GET' || !env.CRON_SECRET || req.headers.authorization!=='Bearer '+env.CRON_SECRET) return res.status(401).end()
  if (!env.DISCORD_WEBHOOK_URL && !(env.DISCORD_TOKEN && env.DISCORD_CHANNEL_ID))
    return res.status(500).end()
  const date=jst(Date.now()).slice(0,10)
  const pages=report(await sources(),date)
  for (const [i,embed] of pages.entries())
    await sendEmbed(embed,'daily-'+date+'-'+i)
  res.status(200).json({pages:pages.length})
}
