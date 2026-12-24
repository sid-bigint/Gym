/** Exercise search that understands gym words ("lat pulldown", "rdl", "db row") and small typos. */
import { EngineExercise, MUSCLE_LABEL, profileOf } from './profile';

const WORDS: Record<string, string> = {
    db: 'dumbbell', dumbell: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', ohp: 'overhead press',
    rdl: 'romanian deadlift', tricep: 'triceps', bicep: 'biceps', flye: 'fly', flyes: 'fly', flies: 'fly', flys: 'fly',
    pulldowns: 'pulldown', pushup: 'push up', pushups: 'push up', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up',
    situp: 'sit up', situps: 'sit up', abs: 'abs', delts: 'delts', delt: 'delts', lateral: 'lateral', lat: 'lat', lats: 'lats',
    narrow: 'close', supinated: 'underhand', pronated: 'overhand', legs: 'legs', bench: 'bench', cgbp: 'close grip bench press', bw: 'bodyweight',
};
const PLURAL_KEEP = new Set(['press', 'triceps', 'biceps', 'abs', 'lats', 'delts', 'traps', 'quads', 'glutes', 'calves', 'hamstrings', 'legs', 'arms', 'chest', 'cross']);

export function searchTokens(text: string): string[] {
    return text.toLowerCase().replace(/[^a-z0-9/ ]+/g, ' ').split(/\s+/).filter(Boolean)
        .flatMap(w => (WORDS[w] ?? w).split(' '))
        .map(w => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && !PLURAL_KEEP.has(w) ? w.slice(0, -1) : w));
}

interface Doc { name: string[]; phrases: string[]; alias: Set<string>; other: Set<string> }
const docs = new Map<string, Doc>();

function docOf(ex: EngineExercise): Doc {
    const key = `${ex.name}|${ex.type}|${ex.target ?? ''}|${ex.muscleGroup}`;
    let doc = docs.get(key);
    if (!doc) {
        const p = profileOf(ex);
        const name = searchTokens(ex.name);
        const words = new Set<string>();
        if (name.includes('lever') || name.includes('sled') || name.includes('smith')) words.add('machine');
        if (p.grip !== 'standard') words.add(p.grip);
        for (const alias of p.aliases) searchTokens(alias).forEach(w => words.add(w));
        doc = {
            name,
            phrases: [name.join(' '), ...p.aliases.map(a => searchTokens(a).join(' '))],
            alias: words,
            other: new Set(searchTokens([ex.type, ex.target ?? '', ex.muscleGroup, p.primary ? MUSCLE_LABEL[p.primary] : ''].join(' '))),
        };
        docs.set(key, doc);
    }
    return doc;
}

/** True when the words differ by at most one letter added, dropped, changed or swapped. */
export function almostSame(a: string, b: string): boolean {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

function wordScore(word: string, doc: Doc): number {
    if (doc.name.includes(word)) return 12;
    if (doc.alias.has(word)) return 11;
    if (doc.other.has(word)) return 6;
    if (word.length >= 2 && doc.name.some(w => w.startsWith(word))) return 8;
    if (word.length >= 2 && [...doc.alias].some(w => w.startsWith(word))) return 7;
    if (word.length >= 3 && [...doc.other].some(w => w.startsWith(word))) return 4;
    if (word.length >= 4 && (doc.name.some(w => almostSame(word, w)) || [...doc.alias].some(w => almostSame(word, w)))) return 5;
    return 0;
}

/** Best matches first. An empty query returns everything, the most useful exercises first. */
export function searchExercises<T extends EngineExercise>(library: readonly T[], query: string): T[] {
    const words = searchTokens(query);
    const phrase = words.join(' ');
    const rows: { ex: T; score: number; full: boolean }[] = [];
    for (const ex of library) {
        const quality = profileOf(ex).score * 0.35 + (ex.isCustom ? 12 : 0);
        if (words.length === 0) {
            rows.push({ ex, score: quality, full: true });
            continue;
        }
        const doc = docOf(ex);
        let score = 0;
        let hits = 0;
        for (const word of words) {
            const s = wordScore(word, doc);
            if (s > 0) hits++;
            score += s;
        }
        if (hits === 0) continue;
        if (doc.phrases.includes(phrase)) score += 40;
        else if (doc.phrases.some(p => p.startsWith(phrase))) score += 16;
        else if (doc.phrases.some(p => p.includes(phrase))) score += 12;
        rows.push({ ex, score: score + quality, full: hits === words.length });
    }
    // Partial matches only help when nothing matches every word.
    const full = rows.filter(r => r.full);
    return (full.length > 0 ? full : rows)
        .sort((a, b) => b.score - a.score || a.ex.name.length - b.ex.name.length || a.ex.name.localeCompare(b.ex.name))
        .map(r => r.ex);
}
