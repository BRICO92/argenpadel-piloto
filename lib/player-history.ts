import { buildIndividualPadelIQState, type PadelIQState } from "./padeliq-engine";

export type HistoricalTournament = {
  id: string;
  name?: string;
  finalizedAt?: string;
  config?: any;
  fixture?: any;
  results?: any[];
};

export type HistoricalEvolution = {
  match: number;
  rivalId: number;
  result: "W" | "L";
  before: number;
  after: number;
  change: number;
  date?: string;
  tournamentId: string;
  tournamentName: string;
};

export type PlayerHistoricalSummary = {
  rating: number;
  matches: number;
  wins: number;
  losses: number;
  gf: number;
  gc: number;
  tournaments: Array<{
    id: string;
    name: string;
    date?: string;
    rating: number;
    matches: number;
    wins: number;
    losses: number;
  }>;
  evolution: HistoricalEvolution[];
};

function normalizeResults(results: any[]): Array<{
  pairA:number;pairB:number;scoreA:number;scoreB:number;tbA?:number;tbB?:number;status:string;date?:string;
}> {
  return (Array.isArray(results) ? results : []).map((r:any)=>({
    pairA:Number(r.pairA),
    pairB:Number(r.pairB),
    scoreA:Number(r.scoreA||0),
    scoreB:Number(r.scoreB||0),
    tbA:r.tbA,
    tbB:r.tbB,
    status:String(r.status||""),
    date:r.date
  })).filter(r=>Number.isFinite(r.pairA)&&Number.isFinite(r.pairB));
}

export function buildPlayerHistoricalSummary(
  archives: HistoricalTournament[],
  playerId: number
): PlayerHistoricalSummary {
  const ordered=[...archives].filter(Boolean).sort((a,b)=>
    String(a.finalizedAt||a.id).localeCompare(String(b.finalizedAt||b.id))
  );
  let previous:PadelIQState={};
  let rating=1500,matches=0,wins=0,losses=0,gf=0,gc=0;
  const tournaments:PlayerHistoricalSummary["tournaments"]=[];
  const evolution:HistoricalEvolution[]=[];

  for(const tournament of ordered){
    const pairs=Array.isArray(tournament.fixture?.pairs)?tournament.fixture.pairs.map((p:any)=>({
      id:Number(p.id),
      playerIds:[Number(p.a),Number(p.b)].filter((id:number)=>Number.isFinite(id))
    })).filter((p:any)=>Number.isFinite(p.id)&&p.playerIds.length>0):[];
    const players:number[]=[...new Set<number>(pairs.flatMap((p:any)=>p.playerIds))];
    if(!players.includes(playerId))continue;
    const results=normalizeResults(tournament.results ?? []);
    const next=buildIndividualPadelIQState(players,pairs,results,previous);
    const player=next[String(playerId)];
    if(!player)continue;

    previous=next;
    rating=player.rating;
    matches+=player.matches;
    wins+=player.wins;
    losses+=player.losses;
    gf+=player.gf;
    gc+=player.gc;
    tournaments.push({
      id:String(tournament.id),
      name:String(tournament.name||tournament.config?.tournamentName||"Torneo"),
      date:tournament.finalizedAt,
      rating:player.rating,
      matches:player.matches,
      wins:player.wins,
      losses:player.losses
    });
    for(const event of player.evolution){
      evolution.push({
        ...event,
        tournamentId:String(tournament.id),
        tournamentName:String(tournament.name||tournament.config?.tournamentName||"Torneo")
      });
    }
  }

  return {rating,matches,wins,losses,gf,gc,tournaments,evolution};
}
