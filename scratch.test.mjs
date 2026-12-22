import assert from 'node:assert/strict'
import handler from './api/scratch/check.mjs'
Object.assign(process.env,{DISCORD_GUILD_ID:'1',CRON_SECRET:'secret',SCRATCH_TOKEN:'mock',DISCORD_TOKEN:'mock',KV_REST_API_URL:'https://redis.test',KV_REST_API_TOKEN:'test'})
delete process.env.REDIS_URL
let rows=Array.from({length:40},(_,id)=>({id,type:'follow'}))
const db=new Map(), sent=[]
let fail=false
global.fetch=async(url,opts)=>{
  if(url==='https://redis.test'){
    const [op,key,value,...rest]=JSON.parse(opts.body)
    let result
    if(op==='SET'){
      if(rest.includes('NX')&&db.has(key)) result=null
      else {db.set(key,value);result='OK'}
    }else if(op==='GET') result=db.get(key)??null
    else {assert.equal(op,'EVAL');assert.equal(db.get(rest[0]),rest[1]);db.delete(rest[0]);result=1}
    return Response.json({result})
  }
  if(url.startsWith('https://api.scratch.mit.edu/')){
    assert.equal(opts.headers['X-Token'],'mock')
    return Response.json(rows)
  }
  if(url.endsWith('/guilds/1')) return Response.json({id:'1',roles:[{id:'1',permissions:'19456'}]})
  if(url.endsWith('/channels')) return Response.json([{id:'2',type:0}])
  if(url.endsWith('/users/@me')) return Response.json({id:'3'})
  if(url.endsWith('/members/3')) return Response.json({user:{id:'3'},roles:[]})
  assert.ok(url.endsWith('/channels/2/messages'))
  if(fail) return new Response(null,{status:503})
  sent.push(opts.body)
  return Response.json({})
}
async function call(authorization='Bearer secret'){
  const res={setHeader(){},status(code){this.code=code;return this},json(data){return {status:this.code,...data}},end(){return {status:this.code}}}
  return handler({method:'GET',headers:{authorization}},res)
}
async function suite(){
db.clear()
sent.length=0
rows=Array.from({length:40},(_,id)=>({id,type:'follow'}))
assert.equal((await call('wrong')).status,401)
assert.equal((await call()).initialized,true)
assert.equal(sent.length,0)
rows=[{id:40,type:'addcomment',comment_fragment:'private'},...rows.slice(0,39)]
assert.deepEqual((await Promise.all([call(),call()])).map(r=>r.status).sort(),[200,202])
assert.equal(sent.length,1)
assert.ok(!sent[0].includes('private'))
assert.equal((await call()).newCount,0)
rows=[{id:41,type:'follow'},...rows.slice(0,39)]
fail=true
assert.equal((await call()).status,502)
fail=false
assert.equal((await call()).newCount,1)
assert.equal(sent.length,2)
}
await suite()
import {createServer} from 'node:net'
// Local RESP fixture for the Redis driver. All test commands are ASCII.
const server=createServer(socket=>{
  let buffer=''
  socket.setEncoding('utf8')
  socket.on('data',chunk=>{
    buffer+=chunk
    while(buffer){
      const lines=buffer.split('\r\n')
      const n=Number(lines[0].slice(1))
      if(!n||lines.length<2*n+2) return
      const args=Array.from({length:n},(_,i)=>lines[2*i+2])
      buffer=lines.slice(2*n+1).join('\r\n')
      if(args[0]==='CLIENT'){socket.write('+OK\r\n');continue}
      const [op,key,value,...rest]=args
      if(op==='SET'){
        if(rest.includes('NX')&&db.has(key)) socket.write('$-1\r\n')
        else {db.set(key,value);socket.write('+OK\r\n')}
      }else if(op==='GET'){
        const data=db.get(key)
        socket.write(data?'$'+data.length+'\r\n'+data+'\r\n':'$-1\r\n')
      }else{
        assert.equal(op,'EVAL')
        assert.equal(db.get(rest[0]),rest[1])
        db.delete(rest[0])
        socket.write(':1\r\n')
      }
    }
  })
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
try{
  delete process.env.KV_REST_API_URL
  delete process.env.KV_REST_API_TOKEN
  process.env.REDIS_URL='redis://127.0.0.1:'+server.address().port
  await suite()
  console.log('Scratch REST and Redis checks passed')
}finally{server.close()}
