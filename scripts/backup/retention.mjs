// Which copies stay: the newest of each of the last 7 days, 4 weeks and 3 months that have copies.
// Counted by copies, not by today's date: if backups stop, nothing old is thrown away.
const KEEP=[[7,d=>d.toISOString().slice(0,10)],[4,week],[3,d=>d.toISOString().slice(0,7)]];
function week(d){return Math.floor((Math.floor(d.getTime()/86_400_000)+3)/7);} // weeks start on Monday, UTC

export function surplus(copies){
  const sorted=[...copies].sort((a,b)=>b.takenAt.localeCompare(a.takenAt)),keep=new Set();
  for(const [limit,period] of KEEP){
    const seen=new Set();
    for(const copy of sorted){
      const key=period(new Date(copy.takenAt));
      if(seen.has(key))continue;
      if(seen.size===limit)break;
      seen.add(key);keep.add(copy);
    }
  }
  return sorted.filter(copy=>!keep.has(copy));
}
