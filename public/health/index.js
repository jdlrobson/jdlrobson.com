const app = document.getElementById('app');
function getLastSunday() {
    const today = new Date();
    const dayOfWeek = today.getDay(); // Sunday is 0, Monday is 1, etc.
    const diff = dayOfWeek === 1 ? 7 : dayOfWeek + 1; // If it's Sunday, go back 7 days, otherwise go back 'dayOfWeek' days
    const lastSunday = new Date(today);
    lastSunday.setDate(today.getDate() - diff);
    return lastSunday;
}
const lastSunday = getLastSunday();
const weekNo = getWeekNumber( lastSunday );
const yearNo = (new Date()).getFullYear();
const SAVE_KEY = yearNo < 2026 ? `week-stats-${weekNo}` : `week-stats-${weekNo}-${yearNo}`;
const LOG = `week-stats-log`;
function getWeekNumber(d) {
    // Copy date so don't modify original
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    // Set to nearest Thursday: current date + 4 - current day number
    // Make Sunday's day number 7
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay()||7));
    // Get first day of year
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    // Calculate full weeks to nearest Thursday
    const weekNo = Math.ceil(( ( (d - yearStart) / 86400000) + 1)/7);
    // Return array of year and week number
    return weekNo;
}

const statsDefaults = ( s ) => Object.assign( {
    exercise: {
        target: 60 * 2.5,
        progress: 0
    },
    walking: {
        target: 240,
        progress: 0
    },
    mehFoods: {
        progress: 0,
        target: 7
    },
    goodFoods: {
        progress: 0,
        target: 14
    },
    badFoods: {
        progress: 0,
        target: 7
    },
    pace: 0
}, s );

const log = (() => {
    try {
        const logtext = localStorage.getItem(LOG) || '[]';
        return JSON.parse(logtext);
    } catch ( e ) {
        return [];
    }
})();

const weekAgo = () => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    d.setHours(0, 0, 0, 0);
    return d;
};

const calculatePastSevenDays = ( log ) => {
    const refDate = weekAgo();
    return log.map((a) => {
        const x = a.match(/Added (-?[0-9]*) to exercise on (.*)$/);
        if(!x) return 0;
        const mins = parseInt( x[1], 10 );
        const isRecent = new Date(x[2]) > refDate;
        return isRecent ? mins : 0;
    } ).reduce( ( prev, current ) => current + prev, 0 );
};

const computedStats = ( stats ) => {
    stats.pace = calculatePastSevenDays( log );
    if ( stats.pace < stats.exercise.progress ) {
        stats.pace =stats.exercise.progress;
    }
    return stats;
};

const stats = (() => {
    try {
        const stats = localStorage.getItem(SAVE_KEY);
        const statsLoaded = statsDefaults( JSON.parse(stats) );
        return computedStats( statsLoaded );
    } catch ( e ) {
        return statsDefaults( {} ); 
    }
})();

const save = () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(stats));
    localStorage.setItem(LOG, JSON.stringify(log.slice(0, 60)));
    refresh();
}

const getLastWeekLocalStorageKey = (pastWeek) => {
    if ( pastWeek < 11 && yearNo === 2026 ) {
        return `week-stats-${pastWeek}`;
    }
    return yearNo < 2026 ? `week-stats-${pastWeek}` : `week-stats-${pastWeek}-${yearNo}`;
}

const previousWeeks = (() => {
    let pastWeek = weekNo;
    const history = [];
    const calc = (s) => Math.floor(
        ( s.progress / s.target ) * 100
    );
    while ( pastWeek > weekNo - 8 ) {
        pastWeek--;
        const previous = localStorage.getItem(getLastWeekLocalStorageKey(pastWeek));
        if ( previous ) {
            const stats = JSON.parse(previous);
            const walkScore = stats.walking ? stats.walking.progress : 0;
            history.push(`[week ${pastWeek}] Exercise: ${calc(stats.exercise)}%  Walking: ${walkScore}mins`);
        } else {
            history.push(`[week ${pastWeek}] n/a`);
        }
    }
    return history;
})();

const refresh = () => {
    app.innerHTML = `
    <h1>Progress week ${ weekNo } / 52</h1>
    <p>Week for ${ lastSunday.getDate() } / ${ lastSunday.getMonth() + 1 } / ${ lastSunday.getFullYear() }
    <h2>Exercise</h2>
    <progress-bar>${stats.exercise.progress / stats.exercise.target}</progress-bar>
    <div>
        <p>Pace: ${stats.pace} minutes (of 150) in last 7 days</p>
    </div>
    <strong>${stats.exercise.progress}</strong>/<strong>${stats.exercise.target}</strong>
    <button data-key="exercise" data-increment="5">+5m</button>
    <button data-key="exercise" data-increment="10">+10m</button>
    <button data-key="exercise" data-increment="15">+15m</button>
    <button data-key="exercise" data-increment="20">+20m</button>
    <button data-key="exercise" data-increment="30">+30m</button>
    <button data-key="exercise" data-increment="45">+45m</button>
    <button data-key="exercise" data-increment="60">+60m</button>
    <button data-key="exercise" data-increment="-10">-10m</button>
    <h2>Walking</h2>
    <progress-bar>${stats.walking.progress / stats.walking.target}</progress-bar>
    <button data-key="walking" data-increment="15">+15m</button>
    <button data-key="walking" data-increment="30">+30m</button>
    <h2>previously</h2>
    <ul class="listBlock listItalic">${previousWeeks.length ? previousWeeks.map((l)=>`<li>${l}</li>`).join('') : 'N/A'}</ul>
    <h2>log</h2>
    <ul class="listBlock listItalic">${log.length ? log.map((l)=>`<li>${l}</li>`).join('') : 'N/A'}</ul>
`;  
}

const updateStat = (key, value) => {
    stats[key].progress += value;
    stats.pace += value;
    log.unshift(`Added ${value} to ${key} on ${new Date()}`);
    save();
}

refresh();
app.addEventListener('click', ( ev ) => {
    const btn = ev.target;
    if ( btn.matches( 'button' ) ) {
        updateStat(btn.dataset.key, parseInt( btn.dataset.increment, 10 ) );
    }
})
