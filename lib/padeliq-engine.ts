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
export type PadelIQPair = { id:number; playerIds:number[] };

/**
 * Builds an individual PadelIQ state from the already calculated pair results.
 * Both players of a pair inherit the pair's rating change, while the pair
 * rating used for the expected score is the average of their current ratings.
 * This keeps the existing tournament result as the source of truth without
 * inventing player-specific match outcomes.
 */
export function buildIndividualPadelIQState(
 players:number[],
 pairs:PadelIQPair[],
 results:Array<{pairA:number;pairB:number;scoreA:number;scoreB:number;tbA?:number;tbB?:number;status:string;date?:string}>,
 previous:PadelIQState={}
):PadelIQState{
 const state:PadelIQState={};
 players.forEach(id=>{
  const old=previous[String(id)];
  state[String(id)]={id,rating:old?.rating??1500,matches:0,wins:0,losses:0,gf:0,gc:0,history:[],lastChange:0,evolution:[]};
 });
 const pairById=new Map(pairs.map(pair=>[pair.id,pair]));
 [...results].map((r,index)=>({r,index}))
  .filter(({r})=>r.status==="FINALIZADO"&&(r.scoreA!==r.scoreB||(r.scoreA===6&&r.scoreB===6&&Number(r.tbA||0)>=10&&Number(r.tbB||0)>=10&&Math.abs(Number(r.tbA||0)-Number(r.tbB||0))>=2)))
  .sort((a,b)=>{const da=a.r.date||"";const db=b.r.date||"";return da===db?a.index-b.index:da.localeCompare(db);})
  .forEach(({r},sequenceIndex)=>{
   const pairA=pairById.get(r.pairA); const pairB=pairById.get(r.pairB);
   if(!pairA||!pairB||pairA.playerIds.length===0||pairB.playerIds.length===0)return;
   const aRatings=pairA.playerIds.map(id=>state[String(id)]?.rating??1500);
   const bRatings=pairB.playerIds.map(id=>state[String(id)]?.rating??1500);
   const pairRatingA=aRatings.reduce((sum,rating)=>sum+rating,0)/aRatings.length;
   const pairRatingB=bRatings.reduce((sum,rating)=>sum+rating,0)/bRatings.length;
   const ea=expected(pairRatingA,pairRatingB);
   const actualA=r.scoreA>r.scoreB?1:r.scoreB>r.scoreA?0:(Number(r.tbA||0)>Number(r.tbB||0)?1:0);
   const factor=marginFactor(r.scoreA,r.scoreB);
   const delta=Math.round(K*factor*(actualA-ea));
   const aWon=Boolean(actualA);
   for(const playerId of pairA.playerIds){
    const player=state[String(playerId)]; if(!player)continue;
    const before=player.rating; player.rating+=delta; player.matches++; player.wins+=aWon?1:0; player.losses+=aWon?0:1; player.gf+=r.scoreA; player.gc+=r.scoreB; player.history.push(aWon?"W":"L"); player.lastChange=delta;
    player.evolution.push({match:sequenceIndex+1,rivalId:r.pairB,result:aWon?"W":"L",before,after:player.rating,change:delta,date:r.date});
   }
   for(const playerId of pairB.playerIds){
    const player=state[String(playerId)]; if(!player)continue;
    const before=player.rating; player.rating-=delta; player.matches++; player.wins+=aWon?0:1; player.losses+=aWon?1:0; player.gf+=r.scoreB; player.gc+=r.scoreA; player.history.push(aWon?"L":"W"); player.lastChange=-delta;
    player.evolution.push({match:sequenceIndex+1,rivalId:r.pairA,result:aWon?"L":"W",before,after:player.rating,change:-delta,date:r.date});
   }
  });
 return state;
}
\n