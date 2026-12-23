#!/usr/bin/env node
/**
 * One-off helper used when swapping the exercise library: finds the closest exercise in
 * src/data/exerciseData.json for every exercise name used by built-in programs, so the
 * Explore programs keep resolving by exact (case-insensitive) name.
 *
 * Usage: node scripts/map-bundle-names.js <file.ts> [--write]
 *   Prints old -> new (score). With --write, rewrites `name: 'Old'` to `name: 'New'` in the file.
 */
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
const write = process.argv.includes('--write');
if (!file) {
    console.error('Usage: node scripts/map-bundle-names.js <file.ts> [--write]');
    process.exit(1);
}

const lib = require(path.join(__dirname, '..', 'src', 'data', 'exerciseData.json')).exercises;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const SYN = {
    bb: 'barbell', db: 'dumbbell', dumbell: 'dumbbell', ez: 'ez', pullups: 'pull', pullup: 'pull',
    pushups: 'push', pushup: 'push', raises: 'raise', curls: 'curl', presses: 'press', rows: 'row',
    extensions: 'extension', squats: 'squat', lunges: 'lunge', crunches: 'crunch', dips: 'dip',
    flyes: 'fly', flies: 'fly', flys: 'fly', deadlifts: 'deadlift', shrugs: 'shrug', kicks: 'kick',
    machine: 'lever', 'bodyweight': 'body',
};
const tokens = (s) => norm(s).split(' ').filter(Boolean).map((t) => SYN[t] || t);

const libTok = lib.map((e) => ({ e, t: new Set(tokens(e.name)), n: norm(e.name) }));

// Hand-picked matches where fuzzy matching gets it wrong or misses.
const OVERRIDES = {
    'Burpees': 'Burpee',
    'Skullcrushers': 'Barbell Lying Triceps Extension Skull Crusher',
    'Mountain Climbers': 'Mountain Climber',
    'Clapping Pushups': 'Clap Push Up',
    'Step Ups': 'Dumbbell Step-Up',
    'Cable Pullover': 'Cable Lying Extension Pullover (with Rope Attachment)',
    'Stiff-Legged Barbell Deadlift': 'Dumbbell Stiff Leg Deadlift',
    'Side Lateral Raise': 'Dumbbell Lateral Raise',
    'Lateral Raise': 'Dumbbell Lateral Raise',
    'Rear Delt Fly': 'Dumbbell Rear Fly',
    'Reverse Flyes': 'Dumbbell Reverse Fly',
    'Triceps Pushdown': 'Cable Triceps Pushdown (v-Bar)',
    'Cable Crossover': 'Cable Standing Up Straight Crossovers',
    'External Rotation': 'Cable Standing Shoulder External Rotation',
    'Lat Pulldown': 'Cable Bar Lateral Pulldown',
    'Leg Curl': 'Lever Lying Leg Curl',
    'Overhead Press': 'Barbell Seated Overhead Press',
    'Barbell Row': 'Barbell Bent Over Row',
    'Barbell Bench Press - Medium Grip': 'Barbell Bench Press',
    'Lunges': 'Dumbbell Lunge',
    'Pullups': 'Pull-Up',
    'Pushups': 'Push-Up',
    'Leg Press': 'Sled 45° Leg Press',
    'One Arm Dumbbell Row': 'Dumbbell One Arm Bent-Over Row',
    'Incline Dumbbell Press': 'Dumbbell Incline Bench Press',
    'Seated Dumbbell Press': 'Dumbbell Seated Shoulder Press',
    'Bench Dips': 'Bench Dip On Floor',
    'Cable Flyes': 'Cable Standing Fly',
    'Seated Calf Raise': 'Dumbbell Seated Calf Raise',
    'Barbell Split Squat': 'Barbell Split Squat V. 2',
    'Wrist Curl': 'Barbell Palms Up Wrist Curl Over A Bench',
    'Dumbbell Bicep Curl': 'Dumbbell Alternate Biceps Curl',
    'Crunch': 'Crunch Floor',
    'Crunches': 'Crunch Floor',
    'Bicycle Crunch': 'Band Bicycle Crunch',
    'Dips - Chest Version': 'Chest Dip',
    'Dips - Triceps Version': 'Triceps Dip',
    'Dumbbell Walking Lunge': 'Dumbbell Lunge',
    'Pallof Press': 'Band Horizontal Pallof Press',
    'Renegade Row': 'Kettlebell Alternating Renegade Row',
    'Ab Wheel Rollout': 'Wheel Rollerout',
    'Cable Pull Through': 'Cable Pull Through (with Rope)',
    'L-Sit': 'L-Sit On Floor',
    'Alternating Floor Press': 'Kettlebell One Arm Floor Press',
    'Clean': 'Dumbbell Clean',
};
const MIN_AUTO_SCORE = 0.8; // below this, keep the original name (it becomes a custom exercise)
const libNames = new Set(lib.map((e) => e.name));
Object.values(OVERRIDES).forEach((v) => {
    if (!libNames.has(v)) throw new Error(`Override target not in library: ${v}`);
});

function best(name) {
    if (OVERRIDES[name]) return { name: OVERRIDES[name], score: 2 };
    const q = tokens(name);
    const qs = new Set(q);
    const exact = libTok.find((x) => x.n === norm(name));
    if (exact) return { name: exact.e.name, score: 1 };
    let top = null;
    for (const x of libTok) {
        let inter = 0;
        qs.forEach((t) => x.t.has(t) && inter++);
        if (!inter) continue;
        const union = new Set([...qs, ...x.t]).size;
        // Jaccard, plus a small bonus for covering every query token, minus a length penalty
        let score = inter / union + (inter === qs.size ? 0.15 : 0) - Math.abs(x.t.size - qs.size) * 0.01;
        if (!top || score > top.score) top = { name: x.e.name, score };
    }
    return top || { name: null, score: 0 };
}

let src = fs.readFileSync(file, 'utf8');
const names = [...new Set([...src.matchAll(/name:\s*'([^']+)',\s*sets:/g)].map((m) => m[1]))];
const map = {};
names.forEach((n) => (map[n] = best(n)));

const rows = names.map((n) => ({ n, ...map[n] })).sort((a, b) => a.score - b.score);
rows.forEach((r) => console.log(`${r.score.toFixed(2)}  ${r.n}  ->  ${r.name}`));
console.log(`\n${names.length} unique names, ${rows.filter((r) => r.score < 0.5).length} below 0.50`);

if (write) {
    names.forEach((n) => {
        if (map[n].name && map[n].name !== n && map[n].score >= MIN_AUTO_SCORE) {
            const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            src = src.replace(new RegExp(`name:\\s*'${esc}',(\\s*sets:)`, 'g'), `name: '${map[n].name.replace(/'/g, "\\'")}',$1`);
        }
    });
    fs.writeFileSync(file, src);
    console.log('Rewrote', file);
}
