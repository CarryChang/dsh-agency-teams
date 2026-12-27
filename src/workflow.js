/** Stages are barriers. A selected subset keeps only the stages it needs. */
const barriers={
  debug:[ [0], [1], [2] ],
  mvp:[ [0,1], [2], [3] ],
  feature:[ [0], [1,2], [3] ],
  review:[ [0,1,2] ],
  launch:[ [0,3], [1,2], [4] ],
  design:[ [0], [1], [2] ],
  incident:[ [0,1], [2] ],
  media:[ [0], [1,2,3] ],
  data:[ [0], [1,2] ],
  research:[ [0], [1], [2] ],
  strategy:[ [0,1,2] ],
  mini:[ [0], [1], [2] ],
  iot:[ [0], [1,2], [3] ],
}

/** Preserve task order, placing extra advisory roles in the first pass. */
export function waves(ids,team) {
  if (!team) return [ids]
  const groups=barriers[team.id].map(row=>row.map(i=>team.ids[i]).filter(id=>ids.includes(id)))
  groups[0].push(...ids.filter(id=>!team.ids.includes(id)))
  return groups.filter(row=>row.length)
}

/** Return a concise schedule, preserving dependency barriers on the host. */
export function schedule(ids,team,parallel,byId) {
  return waves(ids,team).map(row=>row.map(id=>byId.get(id).name).join(parallel?' + ':'、'))
}
