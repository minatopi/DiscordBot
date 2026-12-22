import {createHmac,timingSafeEqual} from 'node:crypto'
import {env,json,sources} from '../shared.mjs'
import {analyze} from '../analysis.mjs'
import {report} from './daily.mjs'
import {app} from '../commands.mjs'

export default async function handler(req,res){
  const id=req.body?.messageId
  const timestamp=req.headers['x-timestamp']
  const reportOnly=req.body?.reportChannelId!==undefined
  const channel=reportOnly?req.body.reportChannelId:env.DISCORD_CHANNEL_ID
  if(reportOnly && (typeof channel!=='string'||!/^\d{17,20}$/.test(channel))) return res.status(400).end()
  const scope=reportOnly?'chanpro-report-v1':'chanpro-analysis-v1'
  if(req.method!=='POST'||!channel||!env.DISCORD_TOKEN||typeof id!=='string'||!/^\d{17,20}$/.test(id)||
     !/^\d{13}$/.test(timestamp)||Math.abs(Date.now()-Number(timestamp))>60000)
    return res.status(401).end()
  const signature=createHmac('sha256',env.DISCORD_TOKEN)
    .update([scope,timestamp,channel,id].join(':')).digest('hex')
  const expected=Buffer.from('Bearer '+signature)
  const actual=Buffer.from(req.headers.authorization||'')
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected)) return res.status(401).end()

  const url='https://discord.com/api/v10/channels/'+channel+'/messages'
  const headers={Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'}
  let text
  if(!reportOnly){
    const message=await json(url+'/'+id,{headers})
    if(message.author.bot||message.webhook_id) return res.status(204).end()
    text=message.content.trim()
  }
  let pages
  if(reportOnly || text==='レポート'){
    const date=new Date(Date.now()+32400000).toISOString().slice(0,10)
    pages=report(await sources(),date)
  } else {
    const mention=new RegExp('<@!?'+(await app()).id+'>','g')
    if(!text.match(mention)) return res.status(204).end()
    const question=text.replace(mention,'').trim()
    if(!question) pages=[{description:'メンションの後に分析したいことを書いてください。'}]
    else if(!env.OPENAI_API_KEY) pages=[{description:'AI分析の設定が完了していません。'}]
    else pages=await analyze(channel,id,question,await sources())
  }
  for(const [i,embed] of pages.entries()){
    await json(url,{method:'POST',headers,body:JSON.stringify({
      embeds:[embed],message_reference:{message_id:id},allowed_mentions:{parse:[],replied_user:false},
      nonce:id+'-'+i,enforce_nonce:true
    })})
  }
  return res.status(204).end()
}
