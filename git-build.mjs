// Portable Netlify build. Never fall back to serving the repository root.
import {execFileSync} from 'node:child_process'
import {createDecipheriv,createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {existsSync,mkdirSync,writeFileSync,readFileSync,lstatSync,copyFileSync} from 'node:fs'
import {dirname} from 'node:path'
const env=process.env
if(env.CONTEXT!=='production'||env.BRANCH!=='main'||env.SITE_ID!=='2025faa6-106d-4273-b38b-063df807f3df')throw Error('Production build only')
const key=Buffer.from(env.BD_BUILD_KEY||'','base64'),runtime=Buffer.from(env.BD_RUNTIME_WRAP||'','base64')
if(key.length!==32||runtime.length!==32||key.equals(runtime))throw Error('Missing independent build secrets')
delete env.BD_BUILD_KEY
delete env.BD_RUNTIME_WRAP
for(const path of ['runtime','public','functions','production-secrets.mjs'])if(existsSync(path))throw Error('Fresh workspace required')
const bytes=readFileSync('membership.sealed')
const dec=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
dec.setAAD(Buffer.from('bitcoin-daily/site/v1'))
dec.setAuthTag(bytes.subarray(12,28))
const payload=JSON.parse(gunzipSync(Buffer.concat([dec.update(bytes.subarray(28)),dec.final()])))
if(payload.version!==2||!Number.isInteger(payload.parts)||payload.parts<1)throw Error('Version mismatch')
function save(name,data){
  if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.includes('..')||name.startsWith('/'))throw Error('Invalid file')
  mkdirSync(dirname(name),{recursive:true})
  writeFileSync(name,data,{flag:'wx',mode:0o600})
}
for(const [name,data] of Object.entries(payload.files)){
  if(!/^(runtime\/(member|protected)\/|runtime\/ca\.crt$|functions\/|production-secrets\.mjs$)/.test(name))throw Error('Private file placement')
  save(name,Buffer.from(data,'base64'))
}
for(const path of ['functions/membership.mjs','functions/audience-sync.mjs','production-secrets.mjs','runtime/member/sync.js','runtime/protected/study.pdf'])if(!existsSync(path))throw Error('Incomplete membership release')
execFileSync(process.platform==='win32'?'npm.cmd':'npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd:'runtime/member',shell:process.platform==='win32',stdio:'inherit'})
save('runtime/production.bin',runtime)
const sealed=new Set()
const protectedPath=f=>/^(guides\/files\/|guides\/[^/]+\/index\.html$)|\.(pdf|zip)$/i.test(f)
for(let i=0;i<payload.parts;i++){
  const blob=readFileSync('guides-'+i+'.sealed')
  const open=createDecipheriv('aes-256-gcm',key,blob.subarray(0,12))
  open.setAAD(Buffer.from('bitcoin-daily/guides/'+payload.release+'/'+i))
  open.setAuthTag(blob.subarray(12,28))
  const originals=JSON.parse(gunzipSync(Buffer.concat([open.update(blob.subarray(28)),open.final()])))
  for(const [f,data] of Object.entries(originals)){
    if(!protectedPath(f))throw Error('Invalid guide path')
    save('runtime/'+f,Buffer.from(data,'base64'))
    sealed.add(f)
  }
}
if(execFileSync('git',['ls-files','--','guides/files/*','guides/*/index.html','*.pdf','*.zip'],{encoding:'utf8'}).trim())
  throw Error('Remove unsealed guide originals from the Git index before publishing')
const files=execFileSync('git',['ls-files','-z','--','assets','blog','charts','cycle','guides','research','index.html','styles.css','not-a-stock.html','is-bitcoin-daily-legit.html','the-cycle-phase-playbook.pdf','sitemap.xml','robots.txt'],{encoding:'utf8'}).split('\0').filter(f=>!f.toLowerCase().includes('bitcoin-recovery-playbook')&&
  (/\.(html|png|jpe?g|webp|svg|ico|css|pdf|zip|csv)$/i.test(f)||['charts/charts_data.json','cycle/clock_data.json','sitemap.xml','robots.txt'].includes(f)))
for(const f of ['index.html','not-a-stock.html','blog/index.html','charts/charts_data.json','cycle/clock_data.json'])if(!files.includes(f))throw Error('Missing required content')
for(const f of [...files,'_redirects','charts/charts.js']){
  let current=''
  for(const part of f.split('/')){
    current=current?current+'/'+part:part
    if(!part||part==='..'||part.includes('\\')||lstatSync(current).isSymbolicLink())throw Error('Unsafe content path')
  }
  if(protectedPath(f)){
    if(!sealed.has(f))throw Error('Unexpected unsealed guide '+f)
    continue
  }
  const dest=(/^guides\/files\/|\.pdf$|\.zip$|\.html$|\.xml$|\.txt$|^_redirects$|\.js$/i.test(f)?'runtime/':'public/')+f
  mkdirSync(dirname(dest),{recursive:true})
  copyFileSync(f,dest)
}
for(const f of sealed)if(!files.includes(f))files.push(f)
const catalog=JSON.parse(readFileSync('runtime/protected/guide-map.json','utf8'))
for(const f of files){
  const key=/^guides\/([^/]+)\/index\.html$/.exec(f)?.[1]
  if(!key)continue
  if(!Object.hasOwn(catalog,key))throw Error('Prepare reader for new guide '+key)
  const record=catalog[key]
  for(const path of record.files)if(!files.includes(path.slice(1)))throw Error('Missing guide download '+path)
  if(createHash('sha256').update(readFileSync('runtime'+record.files[0])).digest('hex')!==record.source)throw Error('Refresh guide conversion for '+key)
}
save('runtime/routes.txt',files.join('\0'))
console.log('Packaged membership, scheduled sync and',files.length,'tracked content files')

if(existsSync('functions/coaching-recovery.mjs'))throw Error('Recovery function collision')
copyFileSync('coaching-recovery.mjs','functions/coaching-recovery.mjs')
