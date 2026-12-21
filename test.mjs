import {createHmac} from 'node:crypto'
import assert from 'node:assert/strict'
import analyze from './api/analyze.mjs'
import {report} from './api/daily.mjs'
const now='2026-12-20T15:00:00Z'
const today={posts:[{key:'a',title:'A',views:2,like:1}],last_updated:now}
const yesterday={posts:[{...today.posts[0],views:1}],last_updated:now}
const logs={logs:[{timestamp:now,event:'new'},{timestamp:'2026-12-20T14:59:00Z',event:'old'}]}
const page=report({today,yesterday,logs},'2026-12-21')[0].description
assert.match(page,/1→2/)
assert.match(page,/new/)
assert.doesNotMatch(page,/old/)
Object.assign(process.env,{DISCORD_TOKEN:'test',DISCORD_CHANNEL_ID:'1'})
let reply
global.fetch=async (url,opts)=>{
  if(url.includes('openai.com')){
    const input=JSON.parse(JSON.parse(opts.body).input)
    assert.deepEqual(input,{question:'ask',history:[{bot:false,text:'past'}],today,yesterday,logs})
    return Response.json({output:[{content:[{text:'answer'}]}]})
  }
  if(opts.body) reply=JSON.parse(opts.body)
  return Response.json(url.endsWith('logs.json')?logs:url.endsWith('data.json')?today:url.endsWith('yesterday.json')?yesterday:url.includes('?')?[{author:{bot:false},content:'past'}]:{author:{bot:false},content:'ask'})
}
const id='123456789012345678'
const res={status(code){this.code=code;return this},end(){}}
const req={method:'POST',headers:{},body:{messageId:id}}
await analyze(req,res)
assert.equal(res.code,401)
const timestamp=String(Date.now())
req.headers['x-timestamp']=timestamp
req.headers.authorization='Bearer '+createHmac('sha256','test').update(['chanpro-analysis-v1',timestamp,'1',id].join(':')).digest('hex')
await analyze(req,res)
assert.equal(res.code,200)
assert.equal(reply.message_reference.message_id,id)
assert.equal(reply.content,'answer')
