import React from 'react'

const palette=[
  ['#ccece4','#22685f'],['#dde6ff','#445fa3'],['#ffe2d3','#b6513a'],
  ['#fae6b6','#94621f'],['#e8def8','#715497'],['#cfe8f4','#216583'],
]
const styles=[
  'M17 31Q11 8 34 7Q53 6 48 32L44 26L41 19Q32 26 21 23Z',
  'M16 30Q8 21 15 16Q12 10 22 9Q27 2 34 7Q44 2 47 13Q57 16 48 31L44 21Q38 24 32 19Q25 25 20 22Z',
  'M16 30Q11 9 32 8Q53 8 48 33L44 27Q34 24 29 16Q26 23 19 26Z',
  'M16 29Q13 20 17 12L25 14Q37 4 48 10L45 15Q52 14 48 33L43 22Q29 18 21 23L19 30Z',
  'M15 34Q12 8 32 8Q54 9 49 35L45 31L43 22L37 22L35 17L34 22L21 22L19 32Z',
]

/** Stable, fictional vector portraits. No network or external avatar provider. */
export function Portrait({id,size=46}) {
  let seed=9
  for(const c of id) seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
  const [bg,shirt]=palette[seed%palette.length]
  const skin=['#ffcc9f','#eaa578','#f4bb91','#ba7756','#94583e'][(seed>>>4)%5]
  const hair=['#303447','#50332c','#754639','#242938','#553442'][(seed>>>8)%5]
  const style=(seed>>>12)%styles.length
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{borderRadius:'50%',flex:'none',background:bg}}>
    {style===2 && <circle cx="33" cy="11" r="10" fill={hair}/>}
    {style===4 && <rect x="15" y="17" width="34" height="33" rx="10" fill={hair}/>}
    <path d="M5 67Q8 47 32 47T59 67" fill={shirt}/>
    <path d="M24 48L32 60L40 48" fill="#ffffff" opacity=".9"/>
    <rect x="27" y="37" width="10" height="15" rx="5" fill={skin}/>
    <g fill={skin}><circle cx="18" cy="31" r="4"/><circle cx="46" cy="31" r="4"/><rect x="18" y="12" width="28" height="34" rx="14"/></g>
    <path d={styles[style]} fill={hair}/>
    <g fill="#2e2630"><ellipse cx="26" cy="30" rx="1.4" ry="1.8"/><ellipse cx="38" cy="30" rx="1.4" ry="1.8"/></g>
    <path d="M29 37Q32 40 35 37" stroke="#703632" strokeLinecap="round" strokeWidth="1.5" fill="none"/>
    {seed%3===0 && <g stroke="#303447" fill="none" strokeWidth="1.4"><circle cx="25.5" cy="30.5" r="5"/><circle cx="38.5" cy="30.5" r="5"/><path d="M30 30H34"/></g>}
  </svg>
}
