export const env = process.env
export async function json(url, options = {}) {
  const r = await fetch(url, {signal: AbortSignal.timeout(80000), ...options})
  if (!r.ok) throw Error(new URL(url).hostname + ' HTTP ' + r.status)
  return r.json()
}
export function discord(path = '', body) {
  return json('https://discord.com/api/v10/channels/' + env.DISCORD_CHANNEL_ID + '/messages' + path, {
    headers: {Authorization: 'Bot ' + env.DISCORD_TOKEN, 'Content-Type':'application/json'},
    ...(body && {method:'POST', body:JSON.stringify({...body, allowed_mentions:{parse:[], replied_user:false}})})
  })
}
export async function sources() {
  const [today,yesterday,logs] = await Promise.all(['data','data-yesterday','logs'].map(
    name => json('https://minatopi.github.io/chanpro-api/' + name + '.json')))
  if (![today.posts,yesterday.posts,logs.logs].every(Array.isArray)) throw Error('Invalid feed')
  return {today,yesterday,logs}
}
export function authorized(req, method, secret) {
  return req.method === method && secret && req.headers.authorization === 'Bearer ' + secret &&
    env.DISCORD_TOKEN && env.DISCORD_CHANNEL_ID
}
