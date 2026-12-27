// Convert only the four large background resources in the Windows build.
// Edge ships a WebP encoder. No additional image library is bundled in the EXE.
import {chromium} from '@playwright/test'
import {readFile,readdir,mkdir,writeFile,rm} from 'node:fs/promises'
import {resolve} from 'node:path'

const source=resolve('build/windows-web/art')
const cache=resolve('build/win-obj/art')
await mkdir(cache,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
  const page=await browser.newPage()
  for (const filename of await readdir(source)){
    if(!filename.endsWith('.png'))continue
    const path=resolve(cache,filename+'.webp')
    await rm(path,{force:true})
    const original=await readFile(resolve(source,filename))
    const result=await page.evaluate(async data=>{
      async function decode(url){
        const image=new Image()
        image.src=url
        await image.decode()
        const canvas=document.createElement('canvas')
        canvas.width=image.naturalWidth
        canvas.height=image.naturalHeight
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        ctx.drawImage(image,0,0)
        return {canvas,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data}
      }
      const {canvas,pixels}=await decode('data:image/png;base64,'+data)
      for (const quality of [0.93,0.96,0.99]){
        const url=canvas.toDataURL('image/webp',quality)
        if(!url.startsWith('data:image/webp;base64,') || url.length>=data.length)continue
        const compressed=await decode(url)
        if (canvas.width!==compressed.canvas.width || canvas.height!==compressed.canvas.height)continue
        let delta=0,alpha=true
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i+3]!==compressed.pixels[i+3]){alpha=false;break}
          for(let c=0;c<3;c++)delta+=Math.abs(pixels[i+c]-compressed.pixels[i+c])
        }
        const mean=delta/(pixels.length/4*3)
        if(alpha && mean<4)return {data:url.split(',')[1],quality,mean,width:canvas.width,height:canvas.height}
      }
    },original.toString('base64'))
    if(!result){console.log('Retained original PNG',filename);continue}
    const bytes=Buffer.from(result.data,'base64')
    await writeFile(path,bytes)
    console.log(filename,result.width+'x'+result.height,original.length,'->',bytes.length,
      'bytes, quality',result.quality,'mean channel difference',result.mean.toFixed(2),'/255')
  }
} finally {await browser.close()}
