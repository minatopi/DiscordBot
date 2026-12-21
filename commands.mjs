import {env,json} from './shared.mjs'
export const commands=[
  {name:'report',description:'今日の差分とログを今すぐ表示'},
  {name:'ranking',description:'閲覧数の増加ランキング上位10件'},
  {name:'ai',description:'公開データと直前の会話をAIで分析（管理者向け）',default_member_permissions:'32',
   options:[{type:3,name:'question',description:'分析してほしいこと',required:true,max_length:1000}]},
  {name:'help',description:'コマンドと定時配信の案内'}
]
export async function app() {
  return json('https://discord.com/api/v10/applications/@me',{headers:{Authorization:'Bot '+env.DISCORD_TOKEN},signal:AbortSignal.timeout(2000)})
}
export async function register(application) {
  const {id}=application || await app()
  for(const command of commands)
    await json('https://discord.com/api/v10/applications/'+id+'/commands',{
      method:'POST',headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify({...command,contexts:[0]})
    })
}
