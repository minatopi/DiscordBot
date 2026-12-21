export const env = process.env
export async function json(url, options = {}) {
  const r = await fetch(url, {signal: AbortSignal.timeout(80000), ...options})
  if (!r.ok) throw Error(new URL(url).hostname + ' HTTP ' + r.status)
  return r.json()
}
export function sendEmbed(embed,nonce) {
  const webhook = env.DISCORD_WEBHOOK_URL
  const url = webhook ? new URL(webhook) :
    new URL('https://discord.com/api/v10/channels/' + env.DISCORD_CHANNEL_ID + '/messages')
  const headers = {'Content-Type':'application/json'}
  const body = {embeds:[embed], allowed_mentions:{parse:[]}}
  if (webhook) {
    url.searchParams.set('wait','true')
  } else {
    headers.Authorization = 'Bot ' + env.DISCORD_TOKEN
    Object.assign(body,{nonce,enforce_nonce:true})
  }
  return json(url.href,{method:'POST',headers,body:JSON.stringify(body)})
}
export async function sources() {
  const [today,yesterday,logs] = await Promise.all(['data','data-yesterday','logs'].map(
    name => json('https://minatopi.github.io/chanpro-api/' + name + '.json')))
  if (![today.posts,yesterday.posts,logs.logs].every(Array.isArray)) throw Error('Invalid feed')
  return {today,yesterday,logs}
}
