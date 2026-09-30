export type PadelIQEvolution={match:number;rivalId:number;result:"W"|"L";before:number;after:number;change:number;date?:string};
export type PadelIQPlayer={id:number;rating:number;matches:number;wins:number;losses:number;gf:number;gc:number;history:Array<"W"|"L">;lastChange:number;evolution:PadelIQEvolution[]};
export type PadelIQState=Record<string,PadelIQPlayer>;

const K=32;
const expected=(a:number,b:number)=>1/(1+Math.pow(10,(b-a)/400));
const marginFactor=(a:number,b:number)=>1+Math.min(0.5,Math.abs(a-b)/20);

export function buildPadelIQState(pairIds:number[],results:Array<{pairA:number;pairB:number;scoreA:number;scoreB:number;tbA?:number;tbB?:number;status:string;date?:string}>,previous:PadelIQState={}):PadelIQState{
 const state:PadelIQState={};
 pairIds.forEach(id=>{const old=previous[String(id)];state[String(id)]={id,rating:old?.rating??1500,matches:0,wins:0,losses:0,gf:0,gc:0,history:[],lastChange:0,evolution:[]};});
 [...results].map((r,index)=>({r,index})).filter(({r})=>r.status==="FINALIZADO"&&(r.scoreA!==r.scoreB||(r.scoreA===6&&r.scoreB===6&&Number(r.tbA||0)>=10&&Number(r.tbB||0)>=10&&Math.abs(Number(r.tbA||0)-Number(r.tbB||0))>=2))).sort((a,b)=>{const da=a.r.date||"";const db=b.r.date||"";return da===db?a.index-b.index:da.localeCompare(db);}).forEach(({r},sequenceIndex)=>{
  const a=state[String(r.pairA)]??(state[String(r.pairA)]={id:r.pairA,rating:1500,matches:0,wins:0,losses:0,gf:0,gc:0,history:[],lastChange:0,evolution:[]});
  const b=state[String(r.pairB)]??(state[String(r.pairB)]={id:r.pairB,rating:1500,matches:0,wins:0,losses:0,gf:0,gc:0,history:[],lastChange:0,evolution:[]});
  const ea=expected(a.rating,b.rating); const actualA=r.scoreA>r.scoreB?1:r.scoreB>r.scoreA?0:(Number(r.tbA||0)>Number(r.tbB||0)?1:0); const factor=marginFactor(r.scoreA,r.scoreB);
  const delta=Math.round(K*factor*(actualA-ea));
  const beforeA=a.rating; const beforeB=b.rating;
  a.rating+=delta;b.rating-=delta;a.matches++;b.matches++;a.gf+=r.scoreA;a.gc+=r.scoreB;b.gf+=r.scoreB;b.gc+=r.scoreA;
  const aWon=Boolean(actualA);
  if(aWon){a.wins++;b.losses++;a.history.push("W");b.history.push("L");}else{b.wins++;a.losses++;b.history.push("W");a.history.push("L");}
  a.lastChange=delta;b.lastChange=-delta;
  a.evolution.push({match:sequenceIndex+1,rivalId:r.pairB,result:aWon?"W":"L",before:beforeA,after:a.rating,change:delta,date:r.date});
  b.evolution.push({match:sequenceIndex+1,rivalId:r.pairA,result:aWon?"L":"W",before:beforeB,after:b.rating,change:-delta,date:r.date});
 });
 return state;
}
