// Offline APK verification. No access to signing keys or real customer accounts.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const tools=path.join(process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT||path.join(os.homedir(),'Library/Android/sdk'),'build-tools','36.0.0')
const file=name=>fs.readFileSync(path.join(root,name),'utf8')
const version=file('index.html').match(/name="application-name" content="Kwiz (\d+\.\d+\.\d+)"/)[1]
const code=file('ios/build.sh').match(/<key>CFBundleVersion<\/key><string>(\d+)</)[1]
assert.equal(file('CHANGELOG.md').match(/^## Kwiz (\S+) ·/m)[1],version)
const cli=(command,...args)=>execFileSync(command,args,{maxBuffer:4*1024*1024})
const sdk=(name,...args)=>cli(path.join(tools,name),...args).toString()
const local=file('dist/Kwiz.html').replace('data-host="local"','data-host="android"')
const bridge=file('android/bridge.js')
for(const value of ['"bioId":','__KWIZ_USER__','demo_owner','/reference/','temporary-for-local-test','window.cloudSync=']){
 assert(!local.includes(value)&&!bridge.includes(value),'private data marker')
}
const expected=['AndroidManifest.xml','res/drawable/mark.xml','res/drawable-nodpi-v4/kwiz.png','res/mipmap-anydpi-v26/ic_launcher.xml','resources.arsc','assets/Kwiz.html','assets/bridge.js','classes.dex','META-INF/KWIZ.SF','META-INF/KWIZ.RSA','META-INF/MANIFEST.MF']
let cert
for(const [title,id] of [['Kwiz','app.kwiz.community'],['Kwiz HD','app.kwiz.community.hd']]){
  const name=title+' '+version
  const apk=path.join(root,'dist',name,name+'.apk')
  const info=sdk('aapt','dump','badging',apk)
  assert(info.includes(`package: name='${id}' versionCode='${code}' versionName='${version}'`))
  assert(info.includes(`application-label:'${title}'`))
  assert(info.includes("sdkVersion:'26'")&&info.includes("targetSdkVersion:'36'"))
  assert(info.includes("launchable-activity: name='app.kwiz.personal.MainActivity'"))
  assert(!info.includes('application-debuggable'))
  assert.deepEqual(info.match(/^uses-permission.*$/gm),["uses-permission: name='android.permission.INTERNET'"])
  assert(info.includes("'large' 'xlarge'"))
  cli('unzip','-tq',apk)
  assert.deepEqual(cli('unzip','-Z1',apk).toString().trim().split('\n').sort(),expected.sort())
  const extract=name=>cli('unzip','-p',apk,name)
  assert(extract('assets/Kwiz.html').toString()===local)
  assert(extract('assets/bridge.js').toString()===bridge)
  const dex=extract('classes.dex')
  assert(dex.includes(version)&&dex.includes('KwizAndroid/')&&dex.includes('KwizHD/'))
  assert(dex.includes('https://kwiz.example.invalid/'))
  assert(dex.includes('https://appassets.androidplatform.net/Kwiz.html'))
  for(const marker of ['localhost:8799','127.0.0.1:8799','temporary-for-local-test','@VERSION@','addJavascriptInterface','setWebContentsDebuggingEnabled','demo_owner'])assert(!dex.includes(marker))
  sdk('zipalign','-c','4',apk)
  const sig=sdk('apksigner','verify','--min-sdk-version','26','--verbose','--print-certs',apk)
  assert.match(sig,/Verified using v2 scheme .*: true/)
  const fingerprint=sig.match(/Signer #1 certificate SHA-256 digest: ([0-9a-f]{64})/i)?.[1]
  assert(fingerprint&&!sig.includes('Android Debug'))
  assert.equal(fingerprint,cert||fingerprint)
  cert=fingerprint
  console.log('✓ '+name+' ('+code+')，'+id+'，最低 API 26，目标 API 36，'+fs.statSync(apk).size+' 字节')
}
console.log('✓ 两包签名证书一致，联网权限、版本、对齐、入口、资源清单与内置本地文件通过校验')
