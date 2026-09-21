export type RankingPair={id:number;team:string;pj:number;gf:number;gc:number;dg:number;w:number;l:number;pts:number};
type RankingResult={pairA:number;pairB:number;scoreA:number;scoreB:number;tbA?:number;tbB?:number;status?:string};

const won=(r:RankingResult,id:number)=>{
  if(r.scoreA!==r.scoreB)return r.pairA===id?r.scoreA>r.scoreB:r.scoreB>r.scoreA;
  if(r.scoreA===6&&r.scoreB===6&&r.tbA!==undefined&&r.tbB!==undefined)return r.pairA===id?r.tbA>r.tbB:r.tbB>r.tbA;
  return false;
};

export function buildTournamentRanking(pairs:Array<{id:number;name:string}>,results:RankingResult[]):RankingPair[]{
  const map=new Map<number,RankingPair>();
  pairs.forEach(p=>map.set(Number(p.id),{id:Number(p.id),team:p.name,pj:0,gf:0,gc:0,dg:0,w:0,l:0,pts:0}));
  const official=results.filter(r=>!r.status||r.status==="FINALIZADO");
  official.forEach(r=>{
    const a=map.get(Number(r.pairA)),b=map.get(Number(r.pairB));if(!a||!b)return;
    const sa=Number(r.scoreA||0),sb=Number(r.scoreB||0);a.pj++;b.pj++;a.gf+=sa;a.gc+=sb;b.gf+=sb;b.gc+=sa;
    if(won({...r,scoreA:sa,scoreB:sb},a.id)){a.w++;a.pts+=3;b.l++;}else if(won({...r,scoreA:sa,scoreB:sb},b.id)){b.w++;b.pts+=3;a.l++;}
  });
  const rows=[...map.values()].map(r=>({...r,dg:r.gf-r.gc}));
  return rows.sort((x,y)=>{
    if(y.pts!==x.pts)return y.pts-x.pts;
    const direct=official.find(r=>(Number(r.pairA)===x.id&&Number(r.pairB)===y.id)||(Number(r.pairA)===y.id&&Number(r.pairB)===x.id));
    if(direct){const xw=won(direct,x.id),yw=won(direct,y.id);if(xw&&!yw)return -1;if(yw&&!xw)return 1;}
    if(y.dg!==x.dg)return y.dg-x.dg;
    return y.w-x.w;
  });
}
