import {env,json} from './shared.mjs'
const discord=path=>json('https://discord.com/api/v10'+path,{
  headers:{Authorization:'Bot '+env.DISCORD_TOKEN},signal:AbortSignal.timeout(5000)
})
let cached,expires=0
export async function server(){
  if(env.DISCORD_GUILD_ID) return env.DISCORD_GUILD_ID
  if(cached && Date.now()<expires) return cached
  const guilds=await discord('/users/@me/guilds?limit=2')
  const id=guilds.length===1?guilds[0].id:(await discord('/channels/1578927844996816920')).guild_id
  if(!id) throw Error('Set DISCORD_GUILD_ID')
  cached=id
  expires=Date.now()+300000
  return id
}

export function destinations(guild,channels,roles,member){
  const view=1024n, required=view|2048n|16384n
  const everyone=BigInt(roles.find(r=>r.id===guild.id).permissions)
  const base=roles.filter(r=>member.roles.includes(r.id)).reduce((p,r)=>p|BigInt(r.permissions),everyone)
  function apply(p,entries){
    let allow=0n,deny=0n
    for(const e of entries){allow|=BigInt(e.allow);deny|=BigInt(e.deny)}
    return (p&~deny)|allow
  }
  return channels.filter(c=>{
    if(c.type!==0 || c.nsfw) return false
    const rules=c.permission_overwrites||[]
    const all=rules.filter(r=>r.id===guild.id)
    if(c.id!==guild.system_channel_id && !(apply(everyone,all)&view)) return false
    if(base&8n) return true
    let p=apply(base,all)
    p=apply(p,rules.filter(r=>r.type===0 && member.roles.includes(r.id)))
    p=apply(p,rules.filter(r=>r.id===member.user.id))
    return (p&required)===required
  }).sort((a,b)=>Number(b.id===guild.system_channel_id)-Number(a.id===guild.system_channel_id)||a.position-b.position)
}

export async function dailyChannel(){
  const id=await server()
  const [guild,channels,me]=await Promise.all([discord('/guilds/'+id),discord('/guilds/'+id+'/channels'),discord('/users/@me')])
  const member=await discord('/guilds/'+id+'/members/'+me.id)
  const target=destinations(guild,channels,guild.roles,member)[0]
  if(!target) throw Error('No writable system or public text channel')
  return target.id
}
