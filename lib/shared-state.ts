import { supabase } from "./supabase";
import { assertSafeSharedStateKey } from "./tournament-state-guards";

export async function readSharedState<T>(key:string):Promise<T|null>{
  assertSafeSharedStateKey(key);
  if(!supabase)return null;
  const {data,error}=await supabase.from("app_shared_state").select("data").eq("state_key",key).maybeSingle();
  if(error)return null;
  return (data?.data as T|null)??null;
}

export async function writeSharedState<T>(key:string,data:T){
  assertSafeSharedStateKey(key);
  if(!supabase)return false;
  const {error}=await supabase.from("app_shared_state").upsert(
    {state_key:key,data,updated_at:new Date().toISOString()},
    {onConflict:"state_key"}
  );
  return !error;
}
