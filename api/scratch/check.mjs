import {randomUUID,timingSafeEqual} from 'node:crypto'
import {env,sendEmbed} from '../../shared.mjs'
import {dailyChannel} from '../../guild.mjs'

const state='scratch:fre_bull:ids'
const lock=state+':lock'
const labels={follow:'フォロー',loveproject:'好き',favoriteproject:'お気に入り',addcomment:'コメント',remixproject:'リミックス',studioactivity:'スタジオ活動',curatorinvite:'招待'}

async function check(redis){
  const owner=randomUUID()
  if(await redis('SET',lock,owner,'NX','EX',150)!=='OK') return {busy:true}
  try {
    const saved=await redis('GET',state)
    const previous=saved===null?[]:JSON.parse(saved)
    if(!Array.isArray(previous)) throw Error('Invalid state')
    const response=await fetch('https://api.scratch.mit.edu/users/fre_bull/messages?limit=40&offset=0',{
      headers:{'X-Token':env.SCRATCH_TOKEN,'X-Requested-With':'XMLHttpRequest'},
      signal:AbortSignal.timeout(15000),redirect:'error',cache:'no-store'
    })
    if(!response.ok) throw Error('Scratch HTTP '+response.status)
    const rows=await response.json()
    if(!Array.isArray(rows)||rows.some(m=>!/^\d+$/.test(String(m?.id)))) throw Error('Invalid Scratch response')
    const messages=new Map(rows.map(m=>[String(m.id),m]))
    const known=new Set(previous)
    const fresh=saved===null?[]:[...messages].filter(([id])=>!known.has(id))
    if(fresh.length){
      const counts=new Map()
      for(const [,msg] of fresh){
        const name=Object.hasOwn(labels,msg.type)?labels[msg.type]:'その他'
        counts.set(name,(counts.get(name)||0)+1)
      }
      await sendEmbed(await dailyChannel(),{
        title:'Scratch  ┃  新着通知 '+fresh.length+'件',
        url:'https://scratch.mit.edu/messages/',
        description:[...counts].map(([name,count])=>'**'+name+'**　'+count+'件').join('\n'),
        footer:{text:'fre_bull  •  最新40件を比較'},color:0xffab19,timestamp:new Date().toISOString()
      },'scratch-'+fresh[0][0].slice(-16))
    }
    const ids=[...new Set([...messages.keys(),...known])].slice(0,400)
    if(saved!==JSON.stringify(ids)) await redis('SET',state,JSON.stringify(ids))
    return {initialized:saved===null,newCount:fresh.length}
  } finally {
    await redis('EVAL',"if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end",1,lock,owner)
  }
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  if(!['GET','POST'].includes(req.method)) return res.status(405).end()
  if(!env.CRON_SECRET) return res.status(503).end()
  const expected=Buffer.from('Bearer '+env.CRON_SECRET)
  const actual=Buffer.from(req.headers.authorization||'')
  if(expected.length!==actual.length||!timingSafeEqual(expected,actual)) return res.status(401).end()
  const url=env.KV_REST_API_URL||env.UPSTASH_REDIS_REST_URL
  const token=env.KV_REST_API_TOKEN||env.UPSTASH_REDIS_REST_TOKEN
  if((!env.REDIS_URL&&(!url||!token))||!env.SCRATCH_TOKEN||!env.DISCORD_TOKEN)
    return res.status(503).json({error:'Scratch, Discord or Redis not configured'})
  async function redis(...args){
    const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(5000)})
    if(!r.ok) throw Error('Redis HTTP '+r.status)
    const data=await r.json()
    if(data.error||!Object.hasOwn(data,'result')) throw Error('Redis command failed')
    return data.result
  }
  let client
  try {
    if(env.REDIS_URL){
      const {createClient}=await import('redis')
      client=createClient({url:env.REDIS_URL,socket:{connectTimeout:5000,reconnectStrategy:false}})
      client.on('error',()=>console.error('Scratch Redis connection error'))
      await client.connect()
    }
    const result=await check(client ? (...args)=>client.sendCommand(args.map(String)) : redis)
    return res.status(result.busy?202:200).json(result)
  } catch(error) {
    console.error('Scratch check failed',/^(Scratch|Redis|discord.com) HTTP \d+$/.test(error.message)?error.message:error.name)
    return res.status(502).json({error:'check failed'})
  } finally {
    if(client?.isOpen) client.destroy()
  }
}
