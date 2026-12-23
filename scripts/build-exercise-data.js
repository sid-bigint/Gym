#!/usr/bin/env node
/**
 * Builds src/data/exerciseData.json from the raw hasaneyldrm/exercises-dataset
 * `data/exercises.json` file.
 *
 * Usage: node scripts/build-exercise-data.js <path-to-raw-exercises.json>
 *
 * Output shape: { exercises: [{ sourceId, name, category, type, target, instructions[], images[] }] }
 *  - category : app muscle group (Chest, Back, Legs, Shoulders, Arms, Core, Cardio/Full Body)
 *  - type     : equipment group used by the selector filter chips
 *  - images   : [thumbnail path, gif path] relative to EXERCISE_MEDIA_BASE (see src/data/exerciseMedia.ts)
 *
 * Media is (c) Gym visual - https://gymvisual.com/ - keep the attribution visible in the app.
 */
const fs = require('fs');
const path = require('path');

const input = process.argv[2];
if (!input) {
    console.error('Usage: node scripts/build-exercise-data.js <path-to-raw-exercises.json>');
    process.exit(1);
}

const BODY_PART_TO_CATEGORY = {
    chest: 'Chest',
    back: 'Back',
    shoulders: 'Shoulders',
    neck: 'Shoulders',
    'upper arms': 'Arms',
    'lower arms': 'Arms',
    'upper legs': 'Legs',
    'lower legs': 'Legs',
    waist: 'Core',
    cardio: 'Cardio/Full Body',
};

const EQUIPMENT_TO_TYPE = {
    'body weight': 'Bodyweight',
    dumbbell: 'Dumbbell',
    barbell: 'Barbell',
    'ez barbell': 'Barbell',
    'olympic barbell': 'Barbell',
    'trap bar': 'Barbell',
    cable: 'Cable',
    kettlebell: 'Kettlebell',
    band: 'Band',
    'resistance band': 'Band',
    'leverage machine': 'Machine',
    'smith machine': 'Machine',
    'sled machine': 'Machine',
    'stepmill machine': 'Machine',
    'elliptical machine': 'Machine',
    'skierg machine': 'Machine',
    'stationary bike': 'Machine',
    'upper body ergometer': 'Machine',
    assisted: 'Machine',
};

// The source dataset has a few names with a mangled degree sign ("в°").
const fix = (s) => s.replace(/в°/g, "°");

const titleCase = (s) =>
    s
        .trim()
        .split(' ')
        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
        .join(' ')
        .replace(/-([a-z])/g, (_, c) => '-' + c.toUpperCase());

const raw = JSON.parse(fs.readFileSync(path.resolve(input), 'utf8').replace(/^﻿/, ''));

// Disambiguate duplicate names by appending the equipment group.
const nameCount = {};
raw.forEach((r) => {
    nameCount[r.name.toLowerCase()] = (nameCount[r.name.toLowerCase()] || 0) + 1;
});

const exercises = raw.map((r) => {
    const category = BODY_PART_TO_CATEGORY[r.body_part] || 'Cardio/Full Body';
    const type = EQUIPMENT_TO_TYPE[r.equipment] || 'Other';
    let name = fix(titleCase(r.name));
    if (nameCount[r.name.toLowerCase()] > 1) {
        name += ` (#${r.id})`;
    }
    const steps = (r.instruction_steps && r.instruction_steps.en) || [];
    const fallback = r.instructions && r.instructions.en ? [r.instructions.en] : [];
    return {
        sourceId: String(r.id),
        name,
        category,
        type,
        target: titleCase(r.target || ''),
        instructions: (steps.length ? steps : fallback).map(fix),
        images: [r.image, r.gif_url].filter(Boolean),
    };
});

const out = path.join(__dirname, '..', 'src', 'data', 'exerciseData.json');
fs.writeFileSync(out, JSON.stringify({ exercises }));
console.log(`Wrote ${exercises.length} exercises to ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
