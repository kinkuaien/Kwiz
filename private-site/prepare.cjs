const fs=require('node:fs')
const {hosted,read}=require('../scripts/host.cjs')
fs.writeFileSync(__dirname+'/worker/index.js',read('private-site/server.mjs')+'\nconst html='+JSON.stringify(hosted('private'))+'\n')
