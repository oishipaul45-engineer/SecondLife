import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Heart, BookOpen, Shirt, Armchair, Bike, Laptop, Package } from 'lucide-react';

type Props = { onGive: () => void; onFind: () => void; onNeed: () => void; onCategory: (name: string) => void };
const sayings = ["Hi! I'm Lilo. Every little thing deserves a second chance.", "An unused book could change someone's semester.", "Kindness looks good on you!", "You already have something worth sharing."];
const places = [{name:'Books',label:'The library',Icon:BookOpen},{name:'Clothing',label:'The wardrobe',Icon:Shirt},{name:'Furniture',label:'The cosy home',Icon:Armchair},{name:'Transport',label:'The cycle lane',Icon:Bike},{name:'Electronics',label:'The workshop',Icon:Laptop},{name:'Other',label:'The little shop',Icon:Package}];
export default function LivingHero({onGive,onFind,onNeed,onCategory}: Props) {
  const [speech,setSpeech]=useState(0);
  const face=useRef<SVGGElement>(null);
  const reduce=useReducedMotion();
  useEffect(()=>{
    if(reduce) return;
    function follow(e:PointerEvent){const el=face.current;if(!el)return;const r=el.getBoundingClientRect();el.style.setProperty('--ex',`${Math.max(-3,Math.min(3,(e.clientX-r.left-r.width/2)/65))}px`);el.style.setProperty('--ey',`${Math.max(-3,Math.min(3,(e.clientY-r.top-r.height/2)/65))}px`);}
    window.addEventListener('pointermove',follow,{passive:true});return()=>window.removeEventListener('pointermove',follow);
  },[reduce]);
  return <section className="living-home">
    <div className="living-top"><span><Heart size={14}/> A LITTLE MORE HUMAN</span><span>THE GOOD THINGS GO ROUND / THE GOOD COLLECTIVE.</span></div>
    <div className="living-hero-grid">
      <div className="living-copy"><span className="living-kicker">A COMMUNITY FOR SECOND CHANCES</span><h1>Everything deserves <em>another beginning.</em></h1><p>Somewhere, someone needs what you no longer use. Give everyday things a new home, a new purpose and a new story.</p><div className="living-actions"><button className="button blue" onClick={onGive}>Give something <ArrowUpRight size={19}/></button><button className="button lime" onClick={onFind}>Find something <ArrowUpRight size={19}/></button></div><button className="living-text-button" onClick={onNeed}>Looking for something specific? Ask the community ↗</button></div>
      <div className="living-character"><div className="living-bubble" role="status"><small> LILO SAYS / {String(speech+1).padStart(2,'0')}</small><p>{sayings[speech]}</p></div><motion.button type="button" className="living-lilo" aria-label="Talk to Lilo" onClick={()=>setSpeech(s=>(s+1)%sayings.length)} whileTap={reduce?{}:{scale:.93,rotate:-6}}>
        <svg viewBox="0 0 320 300" aria-hidden="true"><defs><linearGradient id="liloFront" x2="1" y2="1"><stop stopColor="#efcea5"/><stop offset="1" stopColor="#c79565"/></linearGradient><linearGradient id="liloSide" x2="1" y2="1"><stop stopColor="#d9ad7b"/><stop offset="1" stopColor="#a8784f"/></linearGradient></defs><ellipse cx="160" cy="264" rx="91" ry="13" fill="#bdc6ae" opacity=".55"/><g className="living-float"><path d="M82 195 Q40 200 36 153 M239 192 Q278 183 281 139" stroke="#916b49" strokeWidth="9" fill="none" strokeLinecap="round"/><path d="M114 225 L112 257 M200 229 L200 257" stroke="#916b49" strokeWidth="10" strokeLinecap="round"/><path d="M99 259 H119 M187 259 H209" stroke="#69513b" strokeWidth="12" strokeLinecap="round"/><path d="M75 86 L160 42 L245 86 L160 132Z" fill="#edd1a9" stroke="#a47c53"/><path d="M75 86 L160 132 L160 242 L75 196Z" fill="url(#liloFront)" stroke="#a47c53"/><path d="M160 132 L245 86 L245 196 L160 242Z" fill="url(#liloSide)" stroke="#a47c53"/><path d="M111 67 L196 112 L218 101 L133 56Z" fill="#f9e8bb"/><g ref={face}><ellipse cx="99" cy="145" rx="12" ry="16" fill="#fff9e8"/><ellipse cx="137" cy="165" rx="12" ry="16" fill="#fff9e8"/><g className="living-pupils" fill="#302b25"><ellipse cx="99" cy="145" rx="7" ry="10"/><ellipse cx="137" cy="165" rx="7" ry="10"/></g><ellipse cx="88" cy="165" rx="8" ry="4" fill="#db937e"/><ellipse cx="145" cy="186" rx="8" ry="4" fill="#db937e"/><path d={speech%2?'M106 177 Q120 196 130 184 Q119 209 106 177':'M106 177 Q118 194 130 184'} stroke="#51402d" strokeWidth="3" fill="none" strokeLinecap="round"/></g><path d="M203 150 C182 133 174 160 203 186 C232 149 220 134 203 150Z" fill="#536b49"/><text x="177" y="203" fontSize="9" fill="#59432c" transform="rotate(-28 177 203)">HANDLE WITH LOVE</text></g></svg>
      </motion.button><span className="living-hand">psst... click me! ↗</span></div>
    </div>
    <div className="living-notes">{['Someone needs what you already have.','Good things are meant to be passed on.','Not old. Just ready for another story.'].map((note,i)=><motion.div key={note} className={`living-note note-${i}`} drag={!reduce} dragConstraints={{left:-30,right:30,top:-20,bottom:20}} dragSnapToOrigin whileDrag={{zIndex:5}}><small>NOTE / 0{i+1}</small><p>{note}</p><span>♡</span></motion.div>)}</div>
    <div className="living-neighbourhood"><div><span className="living-kicker">YOUR LITTLE NEIGHBOURHOOD</span><h2>Find your corner.</h2><p>Choose a shop to explore real community listings.</p></div><div className="living-shops">{places.map(({name,label,Icon})=><button key={name} onClick={()=>onCategory(name)} className="living-shop"><Icon size={30} strokeWidth={1.5}/><strong>{label}</strong><span>{name} ↗</span></button>)}</div></div>
  </section>;
}

