import {register} from '../commands.mjs'
export default async function handler(req,res){
  if(req.method!=='POST'||!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)
    return res.status(401).end()
  await register()
  res.status(200).json({registered:true})
}
