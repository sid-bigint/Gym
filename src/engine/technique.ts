/** How a pump finisher or a superset is written in a routine: 'pump' or 'superset:1' (the two halves share the number). */
export const writeTechnique = (item: { technique?: 'pump'; superset?: number }): string | null =>
    item.superset ? `superset:${item.superset}` : item.technique ?? null;

export function readTechnique(value?: string | null): { technique?: 'pump'; superset?: number } {
    if (value === 'pump') return { technique: 'pump' };
    const pair = /^superset:(\d+)$/.exec(value ?? '');
    return pair ? { superset: Number(pair[1]) } : {};
}
