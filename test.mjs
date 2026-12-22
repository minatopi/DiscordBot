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
process.env.DISCORD_TOKEN='test'
delete process.env.DISCORD_GUILD_ID
const sent=[]
const guild={id:'123',system_channel_id:'5',roles:[{id:'123',permissions:'19456'}]}
const channels=[{id:'1',position:0,type:0},{id:'5',position:1,type:0}]
const member={user:{id:'9'},roles:[]}
import {destinations} from './guild.mjs'
assert.equal(destinations(guild,channels,guild.roles,member)[0].id,'5')
const hidden={id:'123',deny:'1024',allow:'0',type:0}
assert.equal(destinations(guild,[channels[0],{...channels[1],permission_overwrites:[hidden]}],guild.roles,member)[0].id,'1')
assert.equal(destinations(guild,[{...channels[0],permission_overwrites:[hidden]}],guild.roles,member).length,0)
global.fetch=async (url,opts)=>{
  if(url.endsWith('/guilds?limit=2')) return Response.json([guild])
  if(url.endsWith('/guilds/123')) return Response.json(guild)
  if(url.endsWith('/channels')) return Response.json(channels)
  if(url.endsWith('/users/@me')) return Response.json(member.user)
  if(url.endsWith('/members/9')) return Response.json(member)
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
assert.equal(sent[0].headers.Authorization,'Bot test')
assert.equal(sent[0].url,'https://discord.com/api/v10/channels/5/messages')
const large={...today,posts:Array.from({length:100},(_,i)=>({key:String(i),title:'長い投稿名'.repeat(40),views:i,like:1}))}
const many=report({today:large,yesterday,logs},'2026-12-21')
assert.ok(many.length>1)
assert.ok(many.every(e=>e.description.length<=4096 && /新着|掲載終了|今日のログ/.test(e.description)))
assert.equal(many[0].fields.length,3)
assert.match(many[0].fields[1].value,/4,950/)
assert.match(many.at(-1).footer.text,/JST/)
