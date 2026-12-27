import { memo, useContext, useId } from 'react'
import { Skin } from '../core/themes'

// Small vector headers stay sharp without adding more bitmap sheets to the APK.
const ridge='M0 142 30 134 72 141 104 118 155 139 201 104 229 111 255 83 274 98 296 86 319 75 351 107 373 99 414 130 464 111 500 126 541 106 576 132 600 125V245H0Z'
function Northern({id}:{id:string}){
  return <>
    <defs>
      <linearGradient id={id+'sky'} x2="0" y2="1">
        <stop stopColor="#041633"/><stop offset=".45" stopColor="#11526c"/><stop offset=".78" stopColor="#4eb49f"/><stop offset="1" stopColor="#142942"/>
      </linearGradient>
      <linearGradient id={id+'veil'} x1=".7" x2=".28" y1="0" y2=".95">
        <stop stopColor="#75ffdd" stopOpacity="0"/><stop offset=".63" stopColor="#64efc8" stopOpacity=".23"/><stop offset="1" stopColor="#74ffee" stopOpacity=".9"/>
      </linearGradient>
      <linearGradient id={id+'lake'} x2=".23" y2="1"><stop stopColor="#25728a"/><stop offset="1" stopColor="#072539"/></linearGradient>
      <path id={id+'tree'} d="M0 0 7 19H4l7 14H6l8 13H-14l8-13h-5l7-14h-3Z"/>
    </defs>
    <path fill={'url(#'+id+'sky)'} d="M0 0h600v240H0z"/>
    {[...Array(54)].map((_,i)=><circle key={i} cx={(i*127+13)%587} cy={(i*i*11+23)%114} r={i%8?.7:1.55} fill="#f3fffb" opacity={.35+(i%6)/9}/>)}
    <path fill={'url(#'+id+'veil)'} d="M185 0H605v18C478 67 525 101 376 81S149 104 106 129C90 76 139 45 185 0Z"/>
    <path fill={'url(#'+id+'veil)'} opacity=".69" d="M244 0H591C488 20 497 95 370 79S256 40 158 103Z"/>
    <path fill="none" stroke="#7cfbe0" strokeWidth="1.6" d="M113 126C216 59 273 71 376 81S478 67 605 18" opacity=".54"/>
    <circle cx="412" cy="69" r="32" fill="#dbfff6" opacity=".12"/>
    <path d="M418 43a24 24 0 1 0 17 35A23 23 0 0 1 418 43" fill="#e1fff5"/>
    <path d={ridge} fill="#517795"/>
    <path d="M197 111 255 83 292 89 319 75 349 105 316 92 313 103 305 88 284 99 272 109 254 94 242 103 244 95 217 118Z" fill="#a2cdd5"/>
    <path d={ridge} fill="#1e465f" transform="translate(-60 42) scale(1.13 .82)"/>
    <path d="M-1 135h601v100H0Z" fill={'url(#'+id+'lake)'}/>
    {[...Array(29)].map((_,i)=><rect key={i} x={338+(i*53)%89} y={137+i*2.35} width={i%4*11+14} height="1.5" rx=".7" fill="#abf8ed" opacity={.12+i%4*.11}/>)}
    <path d="M0 133 74 105 163 134 276 151 315 171 395 183 496 161 600 143V240H0Z" fill="#103348"/>
    <path d="M0 148 140 155 282 191 358 195 480 171 600 147V240H0Z" fill="#071d2c"/>
    {[...Array(31)].map((_,i)=>{
      const x=i<16?i*14-3:465+(i-16)*10
      const scale=(i<16?1.7-i*.08:.55+(i-16)*.1)+((i*3)%7)*.09
      return <use key={i} href={'#'+id+'tree'} transform={'translate('+x+' '+(181-scale*46)+') scale('+scale+')'} fill={i%4?'#081f2b':'#0e3342'}/>
    })}
  </>
}
function Sakura({id}:{id:string}){
  return <>
    <defs>
      <linearGradient id={id+'pink'} x2="0" y2="1"><stop stopColor="#793c68"/><stop offset=".5" stopColor="#f1909c"/><stop offset="1" stopColor="#f9ccad"/></linearGradient>
      <g id={id+'petal'}>{[0,72,144,216,288].map(deg=><ellipse key={deg} cx={0} cy={-5} rx={3.5} ry={5.5} transform={'rotate('+deg+')'}/>)}<circle r="2.1" fill="#ffdb9d"/></g>
    </defs>
    <path d="M0 0h600v240H0z" fill={'url(#'+id+'pink)'}/>
    <circle cx="374" cy="100" r="46" fill="#ffb799" opacity=".36"/>
    <circle cx="374" cy="100" r="35" fill="#ffe5c7"/>
    <path d="M168 108h140l25-5h66M365 118h110l11-3h76M195 74h128" stroke="#ffd4c0" strokeWidth="3" strokeLinecap="round" opacity=".52"/>
    <path d="M0 154 123 135 229 117 313 79 370 112 392 118 439 136 497 118 600 142V240H0Z" fill="#aa637d"/>
    <path d="M251 106 313 79 355 103 339 103 324 98 327 105 305 92 298 100 295 97 283 102Z" fill="#ffd7cc"/>
    <path fill="#814766" d={ridge} transform="translate(-20 64) scale(1.1 .88)"/>
    <g transform="translate(413 78) scale(.86)" fill="#522a48">
      <path d="M0-11v30" stroke="#522a48" strokeWidth="3"/>
      {[0,1,2,3].map(i=><g key={i} transform={'translate(0 '+(12+i*20)+') scale('+(1+i*.16)+')'}>
        <path d="M-18 9H18V28H-18Z"/><path d="M0-4Q-9 8-32 10L-25 14H25L32 10Q9 8 0-4Z"/>
        <path d="M-16 16H16" stroke="#e49587" strokeWidth="3" strokeDasharray="3 4"/>
      </g>)}
    </g>
    <path d="M0 173Q106 148 212 180C272 208 321 145 432 154S543 126 600 114V240H0Z" fill="#592c49"/>
    <path d="M610 57Q505 58 435 6M596 58Q502 29 381 46M527 40Q497 13 477 10M600 87Q576 54 540 51" fill="none" stroke="#48263f" strokeWidth="6"/>
    {[...Array(60)].map((_,i)=>{
      const x=382+(i*59)%230,y=16+(i*27)%46+Math.sin(i*12)*13
      return <use key={i} href={'#'+id+'petal'} transform={'translate('+x+' '+y+') scale('+(.34+(i%7)*.12)+')'} fill={['#ee94b1','#ffc3c9','#ad587b','#ffd2d4'][i%4]}/>
    })}
    {[...Array(17)].map((_,i)=><ellipse key={i} cx={0} cy={0} rx="4" ry="1.7" fill="#ffdbd9" transform={'translate('+(211+(i*97)%392)+' '+(75+(i*79)%109)+') rotate('+(i*41)+')'}/>)}
  </>
}
function Beacon({id}:{id:string}){
  return <>
    <defs><linearGradient id={id+'sea'} x2="0" y2="1">
      <stop stopColor="#396698"/><stop offset=".33" stopColor="#f39770"/><stop offset=".62" stopColor="#ffd499"/><stop offset=".62" stopColor="#6d9eba"/><stop offset="1" stopColor="#255379"/>
    </linearGradient></defs>
    <path d="M0 0h600v240H0z" fill={'url(#'+id+'sea)'}/>
    <circle cx="326" cy="119" r="46" fill="#ffe6aa" opacity=".32"/>
    <circle cx="326" cy="119" r="35" fill="#ffefbc"/>
    <path d="M0 136 75 97 157 128 199 122 281 146 366 142 431 128 487 133 600 121V149H0Z" fill="#455b77"/>
    <path d="M39 80h150l29-5h60m-33 25h75m66-13h79m-214 41h113" stroke="#ffd2b2" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".76"/>
    {[...Array(34)].map((_,i)=><rect key={i} x={263+(i*43)%109} y={149+i*1.6} width={i%4*12+16} height="1.35" rx="1" fill="#fff1d2" opacity={.23+i%4*.17}/>)}
    <g stroke="#283c54" strokeWidth="2" fill="none">{[0,1,2].map(i=><path key={i} d="M0 0q8 0 10 5 5-7 12-6" transform={'translate('+(329+i*24)+' '+(61-i%2*13)+') scale('+(i===1?1:.7)+')'}/>)}</g>
    <g transform="translate(412 54) scale(.99)">
      <path d="M-8 26H8l9 80H-17Z" fill="#fff3db"/>
      <path d="M5 26H8l9 80H7Z" fill="#c7a6a1"/>
      <path d="M-10 42H10l2 17H-12ZM-14 76H14l2 15H-16Z" fill="#ba4743"/>
      <path d="M-14 24H14v5H-14ZM-11 9 0 0l11 9Z" fill="#1e344c"/>
      <path d="M-8 10H8v14H-8Z" fill="#ffdf94" stroke="#24364e" strokeWidth="3"/>
      <path d="M0 1V-8M0 32V38M0 64V71" stroke="#24364e" strokeWidth="3"/>
      <path d="M14 101V86l11-7 19 5v17Z" fill="#e2c7af"/><path d="M10 87l14-11 25 7v4Z" fill="#973f33"/>
    </g>
    <path d="M0 169 99 161 220 189 329 193 373 173 391 149 460 143 527 122 600 134V240H0Z" fill="#23465c"/>
    <path d="M0 201 117 184 248 200 381 212 423 176 465 161 492 168 544 140 600 158V240H0Z" fill="#18374c"/>
  </>
}
export const Scene=memo(function Scene({variant}:{variant?:number}){
  const skin=useContext(Skin)
  const n=variant??skin
  const id='sc'+useId().replace(/[^a-zA-Z0-9]/g,'')
  if(n<1||n>3)return null
  return <svg className="scene" aria-hidden="true" viewBox="0 0 600 240" preserveAspectRatio="xMidYMid slice">
    {n===1?<Northern id={id}/>:n===2?<Sakura id={id}/>:<Beacon id={id}/>}
    <defs><linearGradient id={id+'shade'}>
      <stop stopColor="#10122b" stopOpacity=".58"/><stop offset=".62" stopColor="#17172e" stopOpacity="0"/>
    </linearGradient></defs>
    <path d="M0 0h600v240H0z" fill={'url(#'+id+'shade)'}/>
  </svg>
})
