// Data that crosses the worker boundary. Never include source text or raw diagnostics.
export const kinds = [
  'Clothing store',
  'Online store',
  'Browser game',
  'Portfolio',
  'Learning platform',
  'Restaurant',
  'AI app',
  'Blog',
  'Dashboard',
  'Business website',
  'Developer tool',
  'Web project',
] as const;
export type Kind = (typeof kinds)[number];
export const groups = [
  'Files',
  'Code',
  'Navigation',
  'Accessibility',
  'Page essentials',
  'Project setup',
  'User journey',
  'Performance',
  'Privacy',
] as const;
export type Group = (typeof groups)[number];
export const levels = ['Error', 'Warning', 'Suggestion'] as const;
export type Level = (typeof levels)[number];
export type Issue = {
  level: Level;
  group: Group;
  title: string;
  fix: string;
  path: string;
  line: number;
  column?: number;
  target?: string;
};
export type Mode = 'Folder' | 'ZIP' | 'Live page';
export type Profile = { kind: Kind; reasons: string[]; stack: string[]; signals: string[] };
export type Report = Profile & {
  name: string;
  mode: Mode;
  date: string;
  checked: number;
  overview?: {
    media: number;
    bytes: number;
    largest?: { path: string; size: number };
    references: number;
    code: number;
    pages: number;
    elapsed: number;
    htmlBytes?: number;
    responseMs?: number;
  };

  indexed: number;
  skipped: number;
  notes: string[];
  issues: Issue[];
};
export type Source = { path: string; text?: string; size?: number };
export type Input =
  | { mode: 'Folder'; files: { path: string; file: Pick<File, 'size' | 'arrayBuffer'> }[] }
  | { mode: 'ZIP'; file: File };
export type Out = { step: string } | { error: string } | { report: Report };
export type Add = (issue: Issue) => void;
export interface Check {
  add: Add;
  inline?: (path: string, text: string, line: number) => void;
  reference: (
    path: string,
    ref: string,
    line: number,
    kind: 'asset' | 'link' | 'import',
    column?: number
  ) => void;
}
export function journey(profile: Profile, kind: Kind): Issue[] {
  const ideas: Partial<Record<Kind, [string, string, string][]>> = {
    'Clothing store': [
      [
        'sizes',
        'Can shoppers choose a size?',
        'Show sizes and a sizing guide before the add-to-cart button. Test an unavailable size.',
      ],
      [
        'returns',
        'Can shoppers find the return policy?',
        'Link exchanges and returns from the product page and the footer.',
      ],
      [
        'checkout',
        'Can a shopper complete an order?',
        'Follow one product through cart, checkout and confirmation. Include the out-of-stock case.',
      ],
    ],
    'Online store': [
      [
        'checkout',
        'Can a shopper complete an order?',
        'Walk through the cart and checkout. Confirm quantity, delivery cost and total before paying.',
      ],
      ['returns', 'Is the return policy easy to find?', 'Add a visible link near the buying decision.'],
    ],
    'Browser game': [
      [
        'restart',
        'Can players restart a round?',
        'Add a restart control and check that the score, timer and player position reset.',
      ],
      [
        'pause',
        'Can players pause?',
        'Pause the action on focus loss and offer a clear resume control.',
      ],
      [
        'controls',
        'Will a new player know the controls?',
        'Show the keyboard or touch controls before the first round.',
      ],
    ],
    Portfolio: [
      ['contact', 'Can a client reach you?', 'Add a contact link and verify it on mobile.'],
      [
        'work',
        'Can visitors see a finished project?',
        'Include a case study with your role and the outcome.',
      ],
    ],
    'Learning platform': [
      [
        'progress',
        'Can learners pick up where they left off?',
        'Offer a way to resume the most recent lesson.',
      ],
    ],
    Restaurant: [
      ['hours', 'Are opening hours visible?', 'Show opening hours with the address.'],
      ['contact', 'Can visitors make a booking?', 'Give diners a working phone or reservation link.'],
    ],
    'AI app': [
      [
        'loading',
        'Is there feedback while waiting?',
        'Show progress and offer cancel or retry when generation is slow.',
      ],
    ],
    Blog: [
      [
        'author',
        'Can readers tell who wrote each post?',
        'Add an author name and publication date to the article template.',
      ],
    ],
    Dashboard: [
      ['empty', 'What does a new account see?', 'Test an empty dataset and provide a first action.'],
    ],
    'Business website': [
      ['contact', 'Can visitors reach the business?', 'Provide a clear way to contact the team.'],
    ],
  };
  return (ideas[kind] || [])
    .filter(([signal]) => !profile.signals.includes(signal))
    .map(([, title, fix]) => ({
      level: 'Suggestion',
      group: 'User journey',
      title,
      fix,
      path: '',
      line: 0,
    }));
}
