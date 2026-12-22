import assert from 'node:assert/strict'
import daily,{report} from './api/daily.mjs'
const now='2026-12-20T15:00:00Z'
const today={posts:[{key:'a',title:'A',views:2,like:1}],last_updated:now}
const yesterday={posts:[{...today.posts[0],views:1}],last_updated:now}
const logs={logs:[{timestamp:now,event:'new'},{timestamp:'2026-12-20T14:59:00Z',event:'old'}]}
const page=report({today,yesterday,logs},'2026-12-21')[0].description
assert.match(page,/1→2/)
assert.match(page,/new/)
assert.doesNotMatch(page,/old/)
process.env.CRON_SECRET='test'
process.env.DISCORD_WEBHOOK_URL='https://discord.com/api/webhooks/123/test'
const sent=[]
global.fetch=async (url,opts)=>{
  if(opts.body) {
    sent.push({url,body:JSON.parse(opts.body),headers:opts.headers})
    return Response.json({id:'1'})
  }
  assert.ok(url.startsWith('https://minatopi.github.io/chanpro-api/'))
  return Response.json(url.endsWith('logs.json')?logs:url.endsWith('data.json')?today:yesterday)
}
const res={status(code){this.code=code;return this},end(){},json(data){this.data=data}}
const req={method:'GET',headers:{}}
await daily(req,res)
assert.equal(res.code,401)
assert.equal(sent.length,0)
req.headers.authorization='Bearer test'
await daily(req,res)
assert.equal(res.code,200)
assert.equal(sent.length,1)
assert.equal(sent[0].url,process.env.DISCORD_WEBHOOK_URL+'?wait=true')
assert.equal(sent[0].headers.Authorization,undefined)
assert.match(sent[0].body.embeds[0].description,/1→2/)
delete process.env.DISCORD_WEBHOOK_URL
process.env.DISCORD_TOKEN='test'
process.env.DISCORD_CHANNEL_ID='123'
await daily(req,res)
assert.equal(sent[1].headers.Authorization,'Bot test')
assert.equal(sent[1].url,'https://discord.com/api/v10/channels/123/messages')
const large={...today,posts:Array.from({length:100},(_,i)=>({key:String(i),title:'長い投稿名'.repeat(40),views:i,like:1}))}
const many=report({today:large,yesterday,logs},'2026-12-21')
assert.ok(many.length>1)
assert.ok(many.every(e=>e.description.length<=4096 && /新着|掲載終了|今日のログ/.test(e.description)))
assert.equal(many[0].fields.length,3)
assert.match(many[0].fields[1].value,/4,950/)
assert.match(many.at(-1).footer.text,/JST/)
