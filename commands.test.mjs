import assert from 'node:assert/strict'
const today={posts:[{key:'a',title:'A',views:7}],last_updated:new Date()}
const yesterday={posts:[{key:'a',title:'A',views:2}],last_updated:new Date()}
let aiCalls=0
global.fetch=async(url,opts)=>{
  if(url.includes('/channels/')) return Response.json([{content:'past'}])
  if(url.includes('openai.com')){
    aiCalls++
    const input=JSON.parse(JSON.parse(opts.body).input)
    assert.deepEqual(input.history,['past'])
    assert.equal(input.question,'test')
    assert.equal(input.today.posts[0].views,7)
    return Response.json({output:[{content:[{text:'answer'}]}]})
  }
  return Response.json(url.endsWith('logs.json')?{logs:[]}:url.endsWith('yesterday.json')?yesterday:today)
}
import handlerForMessage from './api/analyze.mjs'
import {createHmac} from 'node:crypto'
process.env.DISCORD_TOKEN='mock'
process.env.OPENAI_API_KEY='mock'
const mid='123456789012345678'
const timestamp=String(Date.now())
const guildId='111111111111111111'
process.env.DISCORD_GUILD_ID=guildId
const response={status:code=>({end:()=>code})}
const originalFetch=global.fetch
const replies=[]
let sourceGuild=guildId
global.fetch=async(url,opts)=>{
  if(/channels\/\d+$/.test(url)) return Response.json({guild_id:sourceGuild})
  if(url.endsWith('/'+mid)) return Response.json({author:{bot:false},content:'test'})
  if(url.endsWith('/messages')){
    replies.push({url,...JSON.parse(opts.body)})
    return Response.json({})
  }
  return originalFetch(url,opts)
}
function signed(channelId,kind){
  const signature=createHmac('sha256','mock').update(['chanpro-v2',timestamp,guildId,channelId,mid,kind].join(':')).digest('hex')
  return {method:'POST',headers:{'x-timestamp':timestamp,authorization:'Bearer '+signature},body:{messageId:mid,channelId,guildId,kind}}
}
for(const channel of ['123456789012345678','987654321098765432']){
  for(const kind of ['report','ai']){
    const r=signed(channel,kind)
    assert.equal(await handlerForMessage(r,response),204)
    const sent=replies.at(-1)
    assert.equal(sent.url,'https://discord.com/api/v10/channels/'+channel+'/messages')
    assert.equal(sent.message_reference.message_id,mid)
    if(kind==='report') assert.match(sent.embeds[0].title,/日報/)
    else assert.equal(sent.embeds[0].description,'answer')
    r.body.kind='other'
    assert.equal(await handlerForMessage(r,response),401)
  }
}
sourceGuild='999'
assert.equal(await handlerForMessage(signed(mid,'ai'),response),403)
assert.equal(replies.length,4)

assert.equal(aiCalls,2)
