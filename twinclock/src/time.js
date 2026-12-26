// All calculations are minute-precision UTC instants. Wall clocks never inherit the device zone.
const Clock = (() => {
  const minute = 60000, hour = 60 * minute, day = 24 * hour;
  const earliest = Date.UTC(1970,0,1)-8*hour, latest = Date.UTC(2101,0,1)+5*hour-minute;
  const two = n => String(n).padStart(2,'0');
  const eastern = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
    timeZone: 'America/New_York', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hour12:false
  });
  const trim = ms => Math.floor(ms/minute)*minute;
  function wall(instant, zone) {
    const stamp = trim(instant);
    if (zone === 'bj') return stamp + 8 * hour;
    const bits = {};
    for (const part of eastern.formatToParts(stamp)) {
      if (part.type !== 'literal') bits[part.type] = Number(part.value);
    }
    // Some Android ICU versions render midnight as 24:mm on the same calendar date.
    return Date.UTC(bits.year, bits.month-1, bits.day, bits.hour % 24, bits.minute);
  }
  function parts(ms) {
    const dt = new Date(ms);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth()+1, d = dt.getUTCDate();
    return { y,m,d,h:dt.getUTCHours(),i:dt.getUTCMinutes(), week:'周'+'日一二三四五六'[dt.getUTCDay()],
      iso:y+'-'+two(m)+'-'+two(d), text:m+'月'+d+'日', serial:Math.floor(ms/day) };
  }
  function get(instant, zone) {
    const ms = wall(instant,zone), shift = (ms-trim(instant))/hour;
    return Object.assign(parts(ms),{shift, zone, abbr:zone==='bj'?'UTC+8':shift===-4?'EDT':'EST'});
  }
  function input(iso,h,i) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!Number.isInteger(h)||!Number.isInteger(i)||
      h<0||h>23||i<0||i>59) return NaN;
    const a = iso.split('-').map(Number), ms = Date.UTC(a[0],a[1]-1,a[2],h,i);
    return parts(ms).iso === iso ? ms : NaN;
  }
  function candidates(naive, zone) {
    if (!Number.isFinite(naive)) return [];
    if (zone === 'bj') return [naive - 8*hour];
    // Discover the offsets on either side of the local date, round-trip each candidate.
    const before = naive-day, after = naive+day;
    const offsets = new Set([wall(before,zone)-before, wall(after,zone)-after]);
    return Array.from(offsets).map(o=>naive-o).filter(t=>wall(t,zone)===naive).sort((a,b)=>a-b);
  }
  function display(t, use12) {
    return (use12 ? String(t.h%12||12) : two(t.h))+':'+two(t.i);
  }
  return {minute,hour,day,earliest,latest,two,trim,wall,parts,get,input,candidates,display};
})();
