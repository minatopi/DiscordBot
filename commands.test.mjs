import assert from 'node:assert/strict'
import {generateKeyPairSync,sign} from 'node:crypto'
import {Readable} from 'node:stream'
import handler,{deliver,ranking} from './api/interactions.mjs'
import {commands} from './commands.mjs'
const {privateKey,publicKey}=generateKeyPairSync('ed25519')
const verify_key=publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('hex')
const today={posts:[{key:'a',title:'A',views:7}],last_updated:new Date()}
const yesterday={posts:[{key:'a',title:'A',views:2}],last_updated:new Date()}
assert.match(ranking({today,yesterday}).description,/\+5/)
const calls=[],registered=[]
global.fetch=async(url,opts)=>{
  if(url.endsWith('@me')) return Response.json({id:'42',verify_key})
  if(url.endsWith('/commands')) registered.push(JSON.parse(opts.body).name)
  if(url.includes('/webhooks/')) calls.push(JSON.parse(opts.body))
  if(url.includes('/channels/')) return Response.json([{content:'past'}])
  if(url.includes('openai.com')){
    const input=JSON.parse(JSON.parse(opts.body).input)
    assert.deepEqual(input.history,['past'])
    assert.equal(input.question,'test')
    assert.equal(input.today.posts[0].views,7)
    return Response.json({output:[{content:[{text:'answer'}]}]})
  }
  return Response.json(url.endsWith('logs.json')?{logs:[]}:url.endsWith('yesterday.json')?yesterday:today)
}
async function request(event,bad=false){
  const stamp=String(Math.floor(Date.now()/1000))
  const raw=JSON.stringify(event,null,2)
  const req=Readable.from([Buffer.from(raw)])
  req.method='POST'
  req.headers={'x-signature-timestamp':stamp,'x-signature-ed25519':sign(null,Buffer.from(stamp+raw+(bad?'x':'')),privateKey).toString('hex')}
  return handler(req,{json:x=>x,status:code=>({end:()=>code})})
}
assert.equal(await request({type:1},true),401)
assert.deepEqual(await request({type:1}),{type:1})
await new Promise(resolve=>setImmediate(resolve))
assert.deepEqual(registered,commands.map(c=>c.name))
const event={type:2,guild_id:'1',channel_id:'2',id:'3',application_id:'42',token:'mock'}
process.env.DISCORD_GUILD_ID='1'
delete process.env.OPENAI_API_KEY
assert.equal((await request({...event,guild_id:'999',data:{name:'report'}})).type,4)
assert.equal((await request({...event,data:{name:'ai'}})).type,4)
for(const name of ['report','ranking','ai'])
  await deliver({...event,data:{name,options:[{name:'question',value:'test'}]}})
assert.equal(calls.length,3)
assert.match(calls[1].embeds[0].description,/\+5/)
assert.equal(calls[2].embeds[0].description,'answer')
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
  if(url.endsWith('/'+mid)) return Response.json({author:{bot:false},content:'<@42> test'})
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
