import type { Source, Add, Report } from './model';
export function inspectResources(files: Source[], add: Add) {
  const media = files.filter(
    (f) =>
      /\.(?:png|jpe?g|gif|avif|webp|svg|ico|woff2?|ttf|otf|webm|mp4|mp3|wav)$/i.test(f.path) &&
      f.size !== undefined
  );
  let bytes = 0;
  const largest = media.slice().sort((a, b) => b.size! - a.size!)[0];
  for (const { path, size = 0 } of media) {
    bytes += size;
    const video = /\.(?:mp4|webm|mp3|wav)$/i.test(path);
    if (size === 0)
      add({
        group: 'Files',
        title: 'Empty media file',
        level: 'Error',
        line: 0,
        path,
        fix: 'Restore or replace this zero-byte file. Check the preview after exporting again.',
      });
    else if (size > (video ? 8 : 1) * 1048576)
      add({
        group: 'Performance',
        level: 'Warning',
        line: 0,
        path,
        title: 'Large media file · ' + (size / 1048576).toFixed(1) + ' MiB',
        fix: video
          ? 'Check whether this recording needs to load on page entry. Compress or stream it and retest on mobile data.'
          : 'If this asset ships to users, compare a compressed or resized version. Check its quality and transfer size on a phone.',
      });
  }
  const locks = files.filter((f) =>
    /^(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/.test(f.path)
  );
  if (locks.length > 1)
    add({
      group: 'Project setup',
      level: 'Warning',
      line: 0,
      path: locks[0].path,
      target: locks[1].path,
      title: 'Multiple package manager lockfiles',
      fix: 'Confirm which package manager runs in CI and hosting. Reproduce a clean install with that lockfile before changing anything.',
    });
  return {
    media: media.length,
    bytes,
    largest: largest ? { path: largest.path, size: largest.size! } : undefined,
  };
}
export function scriptChecks(obj: Record<string, unknown>, raw: string, path: string, add: Add) {
  const commands = obj.scripts;
  if (!commands || typeof commands !== 'object' || Array.isArray(commands)) return;
  for (const [name, value] of Object.entries(commands)) {
    const line = raw.slice(0, Math.max(0, raw.indexOf(JSON.stringify(name)))).split('\n').length;
    if (typeof value !== 'string' || !value.trim()) {
      add({
        group: 'Project setup',
        title: 'Empty or invalid npm script',
        level: 'Warning',
        path,
        line,
        fix: 'Use a command string for each script. Verify what the hosting service runs during the build.',
      });
      continue;
    }
    for (const match of value.matchAll(
      /(?:^|&&|\|\||;)\s*npm\s+run(?:-script)?\s+([A-Za-z0-9_.:-]+)(?=$|\s|[;&|])/g
    )) {
      if (!Object.hasOwn(commands, match[1]) && !/--(if-present|workspace)|\bcd\s|--prefix/.test(value))
        add({
          group: 'Project setup',
          level: 'Warning',
          title: 'Script calls a missing npm task',
          path,
          line,
          target: match[1],
          fix: 'Verify the task name and current workspace. Define the task in scripts or correct its caller. No commands were run.',
        });
    }
  }
}
export const checks = [
  [
    'Admin access',
    'Use separate test accounts. Confirm privileged actions require the right role on the server, even if someone hides or reveals a button.',
  ],
  [
    'Database permissions',
    'Verify owner-only reads and writes with test records. Review Supabase RLS or Firebase rules, including storage and anonymous access.',
  ],
  [
    'Private settings',
    'Check your deployment environment and ignore rules. Keep server keys outside public bundles, exported reports and version control.',
  ],
  [
    'Privacy & deletion',
    'Verify consent for personal data, retention and account deletion. Review analytics and logs for unnecessary personal details.',
  ],
  [
    'Backup & recovery',
    'Restore a recent backup into an isolated staging environment. Confirm the data and document who can restore it.',
  ],
  [
    'Build & rollback',
    'Run a clean production build and your own tests in a trusted environment. Confirm how to roll back the release.',
  ],
  [
    'Mobile & accessibility',
    'Try a complete user journey on a small screen, with keyboard navigation, zoom and a slow network.',
  ],
] as const;
export const states = ['Unchecked', 'Verified by me', 'Needs work', 'Not applicable'] as const;
export type ReviewState = (typeof states)[number];
export function manual(statesByIndex: ReviewState[] = []) {
  return checks.map(([name, action], i) => ({ name, action, state: statesByIndex[i] || states[0] }));
}
export function riskPrompt(report: Report, answers: ReviewState[]) {
  return [
    'VIBECODRR · JAS Studios — Help me prepare a safe release for my ' + report.kind + '.',
    'These are manual checks, not confirmed defects. Ask what evidence I have. Give me a short test plan using test users and synthetic data. Never ask for live credentials or production records.',
    ...manual(answers)
      .filter((x) => x.state === 'Needs work' || x.state === 'Unchecked')
      .map((x) => x.name + ' (' + x.state + ') — ' + x.action),
    'Explain how to record and verify each outcome. Do not make changes without my approval.',
  ].join('\n\n');
}
