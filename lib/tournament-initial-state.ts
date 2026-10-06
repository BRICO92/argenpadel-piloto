export type InitialTournamentState = {
 tournamentId:string;
 version:number;
 phase:"CONFIGURACION";
 fixture:null;
 results:unknown[];
 schedule:unknown[];
 knockout:null;
 padeliq:Record<string,never>;
 updatedAt:string;
};

export function buildInitialTournamentStates(tournamentId:string,updatedAt:string){
 const empty={
  fixture:{tournamentId},
  results:{tournamentId,results:[]},
  schedule:{tournamentId,matches:[]},
  knockout:{tournamentId},
  padeliq:{tournamentId},
  pairs:{tournamentId,pairs:[],paid:[],pairColors:{}},
  tournamentState:{
   tournamentId,
   version:1,
   phase:"CONFIGURACION" as const,
   fixture:null,
   results:[],
   schedule:[],
   knockout:null,
   padeliq:{},
   updatedAt
  }
 };
 return empty;
}
