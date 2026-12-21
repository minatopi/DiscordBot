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
process.env.DISCORD_CHANNEL_ID='4'
assert.equal((await request({...event,data:{name:'ai'}})).type,4)
for(const name of ['report','ranking','ai'])
  await deliver({...event,data:{name,options:[{name:'question',value:'test'}]}})
assert.equal(calls.length,3)
assert.match(calls[1].embeds[0].description,/\+5/)
assert.equal(calls[2].embeds[0].description,'answer')
