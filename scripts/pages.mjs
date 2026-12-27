import { readdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { relative, join } from 'node:path'

const output='web-dist/'
const prefix='/rokada-chess/'
for(const file of ['manifest.webmanifest','rokada-180.png','rokada-192.png','rokada-512.png']){
  await copyFile('scripts/pages/'+file,output+file)
}
const html=await readFile(output+'index.html','utf8')
if(!html.includes(prefix+'assets/'))throw Error('Incorrect Pages export base')
const head=[
  '<link rel="manifest" href="'+prefix+'manifest.webmanifest">',
  '<link rel="apple-touch-icon" sizes="180x180" href="'+prefix+'rokada-180.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Рокада">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="description" content="Играйте в шахматы, учитесь на доске и анализируйте партии без регистрации.">'
]
await writeFile(output+'index.html',html.replace('</head>',head.join('\n')+'\n</head>'))
const paths=await readdir(output,{withFileTypes:true,recursive:true})
const list=paths.filter(d=>d.isFile()).map(d=>relative(output,join(d.parentPath,d.name)).replaceAll('\\','/')).sort()
if(list.some(name=>!name||name.startsWith('.')||name.startsWith('/')))throw Error('Unsafe precache URL')
const code=await readFile('scripts/pages/sw.js','utf8')
const hash=createHash('sha256').update(code)
for(const name of list)hash.update(name).update(await readFile(output+name))
const version=hash.digest('hex').slice(0,20)
const header='const PREFIX="rokada-chess:",CACHE=PREFIX+"'+version+'",FILES='+JSON.stringify(list)+'\n'
await writeFile(output+'sw.js',header+code)
await writeFile(output+'.nojekyll','')
await copyFile('LICENSE',output+'LICENSE')
console.log('Pages',version,list.length,'offline resources')
