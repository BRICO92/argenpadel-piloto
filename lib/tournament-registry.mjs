export function mergeTournamentRegistry(localRegistry, cloudRegistry) {
  const byId = new Map();
  for (const item of [...(Array.isArray(localRegistry) ? localRegistry : []), ...(Array.isArray(cloudRegistry) ? cloudRegistry : [])]) {
    if (!item || typeof item !== "object" || item.id === undefined || item.id === null || String(item.id) === "") continue;
    const id = String(item.id);
    byId.set(id, { ...byId.get(id), ...item, id });
  }
  return Array.from(byId.values());
}
