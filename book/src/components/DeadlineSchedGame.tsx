import { useMemo, useState } from 'react';

interface Job { name: string; deadline: number; profit: number }

const JOB_COUNT = 7;
const MAX_DEADLINE = 4;
const BAD = '#dc2626';
const GOOD = '#16a34a';
const BLUE = '#2563eb';

const randInt = (lo: number, hi: number) => Math.floor(Math.random() * (hi - lo + 1)) + lo;

/** Processing in order of deadline is on time whenever any order is. */
const byDeadline = (jobs: Job[]) =>
  [...jobs].sort((a, b) => a.deadline - b.deadline || a.name.localeCompare(b.name));

const onTime = (jobs: Job[]) => byDeadline(jobs).every((job, i) => i < job.deadline);

const profitOf = (jobs: Job[]) => jobs.reduce((sum, job) => sum + job.profit, 0);

/** The greedy algorithm, which is optimal because the independent sets form a matroid. */
const solve = (jobs: Job[]) =>
  [...jobs]
    .sort((a, b) => b.profit - a.profit)
    .reduce<Job[]>((chosen, job) => (onTime([...chosen, job]) ? [...chosen, job] : chosen), []);

/**
 * Random jobs with distinct profits, resampled until the most profitable jobs
 * cannot all be done, so that deadlines matter.
 */
function generate(): Job[] {
  for (;;) {
    const profits = new Set<number>();
    while (profits.size < JOB_COUNT) profits.add(5 * randInt(2, 19));
    const jobs = [...profits].map((profit, i) => ({
      name: 'ABCDEFGHIJ'[i], profit, deadline: randInt(1, MAX_DEADLINE),
    }));
    const top = [...jobs].sort((a, b) => b.profit - a.profit).slice(0, solve(jobs).length);
    if (!onTime(top)) return jobs;
  }
}

const card = {
  width: '5.2em', padding: '6px 4px', borderRadius: 6, textAlign: 'center' as const, lineHeight: 1.35,
};

export function DeadlineSchedGame() {
  const [jobs, setJobs] = useState(generate);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());

  const best = useMemo(() => solve(jobs), [jobs]);
  const schedule = byDeadline(jobs.filter(job => chosen.has(job.name)));
  const late = schedule.filter((job, i) => i >= job.deadline);
  const profit = profitOf(schedule);
  const optimal = late.length === 0 && profit === profitOf(best);
  const accent = optimal ? GOOD : BLUE;
  const slots = Math.max(MAX_DEADLINE, schedule.length);

  function toggle(name: string) {
    const next = new Set(chosen);
    if (!next.delete(name)) next.add(name);
    setChosen(next);
  }

  function message() {
    if (schedule.length === 0) return 'Click jobs to take them on.';
    if (late.length > 0) {
      return (
        <span style={{ color: BAD }}>
          {late.map(j => j.name).join(', ')} {late.length === 1 ? 'finishes' : 'finish'} too late. These jobs cannot all be done on time in any order.
        </span>
      );
    }
    if (optimal) return <strong style={{ color: GOOD }}>Optimal! No set of jobs earns more than {profit}.</strong>;
    return `Every job is on time, for a profit of ${profit}. Can you earn more?`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <button onClick={() => { setJobs(generate()); setChosen(new Set()); }}>New jobs</button>

      <div role="group" aria-label="Jobs" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        {jobs.map(job => {
          const on = chosen.has(job.name);
          return (
            <button key={job.name} onClick={() => toggle(job.name)} aria-pressed={on} style={{
              ...card, cursor: 'pointer', font: 'inherit', fontSize: '0.875em', color: 'var(--text)',
              border: `2px solid ${on ? accent : 'var(--border)'}`,
              background: on ? `color-mix(in srgb, ${accent} 15%, var(--bg))` : 'var(--bg)',
            }}>
              <strong style={{ fontSize: '1.2em' }}>{job.name}</strong><br />
              due {job.deadline}<br />
              pays {job.profit}
            </button>
          );
        })}
      </div>

      <div style={{ fontSize: '0.8em', color: 'var(--text-muted)' }}>Schedule, in order of deadline</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', rowGap: 8 }}>
        {Array.from({ length: slots }, (_, i) => {
          const job = schedule[i];
          const color = !job ? 'var(--border)' : i >= job.deadline ? BAD : accent;
          return (
            <div key={i} style={{ textAlign: 'center', fontSize: '0.875em' }}>
              <div style={{
                ...card, minHeight: '3.4em', margin: '0 2px', border: `2px ${job ? 'solid' : 'dashed'} ${color}`,
                background: job ? `color-mix(in srgb, ${color} 15%, var(--bg))` : undefined,
              }}>
                {job && <><strong style={{ fontSize: '1.2em' }}>{job.name}</strong><br />due {job.deadline}</>}
              </div>
              {/* The time at which the job in this slot finishes. */}
              <div style={{ textAlign: 'right', fontSize: '0.85em', color: 'var(--text-muted)' }}>t = {i + 1}</div>
            </div>
          );
        })}
      </div>

      <div style={{ fontSize: '1.1em' }}>
        On-time profit: <strong>{profitOf(schedule.filter((job, i) => i < job.deadline))}</strong>
      </div>

      <div aria-live="polite" style={{ fontSize: '0.875em', color: 'var(--text-muted)', textAlign: 'center', minHeight: '3em', maxWidth: 480 }}>
        {message()}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => setChosen(new Set())} disabled={chosen.size === 0}>Clear</button>
        <button onClick={() => setChosen(new Set(best.map(j => j.name)))}>Show an optimal set</button>
      </div>
    </div>
  );
}
