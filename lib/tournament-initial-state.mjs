export function buildInitialTournamentStates(tournamentId,updatedAt){
 return {
  fixture:{tournamentId},
  results:{tournamentId,results:[]},
  schedule:{tournamentId,matches:[]},
  knockout:{tournamentId},
  padeliq:{tournamentId},
  pairs:{tournamentId,pairs:[],paid:[],pairColors:{}},
  tournamentState:{
   tournamentId,
   version:1,
   phase:"CONFIGURACION",
   fixture:null,
   results:[],
   schedule:[],
   knockout:null,
   padeliq:{},
   updatedAt
  }
 };
}
