// A throwaway Worker, database and credentials, bound to loopback. No real user secrets are read.
const path=require('node:path')
const os=require('node:os')
const fs=require('node:fs')
const {spawn}=require('node:child_process')
const crypto=require('node:crypto')
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'kwiz-dev-'))
const project=path.resolve(__dirname,'..')
const hash=value=>crypto.createHash('sha256').update(value).digest('hex')
const salt=crypto.randomUUID(), access=crypto.randomUUID()
const initial=crypto.pbkdf2Sync('temporary-for-local-test'+access,salt,100000,32,'sha256').toString('hex')
const values={ACCESS:access,FIRST:initial,SALT:salt,INVITES:['testcode9','testpair8','thirdxx7'].map(hash).join(',')}
const worker=path.join(scratch,'independent')
fs.mkdirSync(worker)
for(const file of ['wrangler.jsonc','server.mjs','accounts.mjs','bundle.js'])fs.copyFileSync(path.join(project,'independent',file),path.join(worker,file))
fs.mkdirSync(path.join(scratch,'dist/Bio'),{recursive:true})
const dir=JSON.parse(fs.readFileSync(path.join(worker,'wrangler.jsonc'))).assets.directory
if(dir==='./public-empty')fs.cpSync(path.join(project,'independent/public-empty'),path.join(worker,'public-empty'),{recursive:true})
else fs.symlinkSync(path.join(project,'dist/Bio/pages'),path.join(scratch,'dist/Bio/pages'),'dir')
const child=spawn('wrangler',['dev','--local','--local-protocol','https','--ip','127.0.0.1','--port','8799','--persist-to',path.join(scratch,'data'),
  ...Object.entries(values).flatMap(([k,v])=>['--var',k+':'+v])],{cwd:worker,stdio:'inherit',env:{...process.env,WRANGLER_SEND_METRICS:'false'}})
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal))
child.on('exit',code=>{
  fs.rmSync(scratch,{recursive:true,force:true})
  process.exitCode=code||0
})
