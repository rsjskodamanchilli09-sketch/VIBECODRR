import { type Kind, type Profile } from './model';
type Rule = [string, RegExp, number?];
const store: Rule[] = [
  ['Cart', /\b(cart|basket|addtocart|add to bag)\b/, 3],
  ['Products', /\b(products?|catalog|sku|storefront)\b/],
  ['Checkout', /\b(checkout|buy now|shop now|shopify|woocommerce)\b/, 3],
  ['Pricing', /\b(price|pricing|discount|shipping|subtotal)\b/],
];
const ranking: [Kind, Rule[]][] = [
  [
    'Developer tool',
    [
      [
        'Development workflow',
        /\b(project inspector|devtools|developer tools?|code editor|debugger|linter|code review|code quality|static analysis|code formatter)\b/,
        4,
      ],
      ['Source files', /\b(syntax|compiler|source files)\b/],
    ],
  ],
  [
    'Browser game',
    [
      ['Game engine', /\b(phaser|kaboom|pixi|game loop|gameloop|godot|playcanvas)\b/, 4],
      [
        'Game state',
        /\b(game over|gameover|high score|highscore|scoreboard|new game|start game|startgame|respawn)\b/,
        3,
      ],
      ['Player', /\b(player|enemies|sprites?|gameplay|level up|score|lives)\b/, 2],
      ['Rendering', /\b(canvas|requestanimationframe|webgl)\b/],
    ],
  ],
  ['Online store', store],
  [
    'Learning platform',
    [
      ['Lessons', /\b(courses?|lessons?|curriculum|syllabus)\b/, 2],
      ['Students', /\b(learning|students?|instructor|enroll|enrol|quiz|assignments?)\b/, 2],
    ],
  ],
  [
    'Portfolio',
    [
      ['Portfolio', /\b(portfolio|my work|selected work|my projects)\b/, 3],
      ['Bio', /\b(about me|resume|freelance|hire me|case stud(y|ies)|designer)\b/, 2],
      ['Projects', /\b(projects|my skills)\b/],
    ],
  ],
  [
    'Restaurant',
    [
      ['Food', /\b(restaurant|pizzeria|cafe|dining|dishes)\b/, 3],
      ['Menu', /\b(menu|reservation|book a table|takeaway)\b/],
    ],
  ],
  [
    'AI app',
    [
      ['AI features', /\b(chatbot|openai|ollama|anthropic|gemini|llm|ai assistant|generative ai)\b/, 3],
      ['Conversations', /\b(prompt|generate|chat|messages|inference|completion)\b/],
    ],
  ],
  [
    'Blog',
    [
      ['Articles', /\b(blog|posts|articles|wordpress)\b/, 2],
      ['Publishing', /\b(author|published|tags|read more|newsletter|mdx)\b/],
    ],
  ],
  [
    'Dashboard',
    [
      ['Dashboard', /\b(dashboard|admin panel|analytics)\b/, 2],
      ['Metrics', /\b(metrics|charts?|revenue|reports|statistics|overview)\b/],
    ],
  ],
  [
    'Business website',
    [
      ['Services', /\b(our services|our team|agency|consulting|services)\b/, 2],
      ['Enquiries', /\b(get a quote|contact us|testimonials|book a call)\b/],
    ],
  ],
];
const cues: Record<string, RegExp> = {
  sizes: /\b(sizes?|sizing|sizechart|measurements)\b/,
  returns: /\b(returns?|refunds?|exchanges?)\b/,
  checkout: /\b(checkout|buy now)\b/,
  restart: /\b(restart|replay|play again|new game|reset game|try again)\b/,
  pause: /\b(pause|resume)\b/,
  controls: /\b(controls|how to play|wasd|arrow keys|instructions)\b/,
  contact: /\b(contact|mailto|tel|call us|reserve|booking)\b/,
  work: /\b(projects|case stud(y|ies)|selected work)\b/,
  progress: /\b(progress|resume|continue learning)\b/,
  hours: /\b(hours|open daily|opening times)\b/,
  loading: /\b(loading|pending|generating|spinner)\b/,
  author: /\b(author|written by)\b/,
  empty: /\b(empty|no data|no results)\b/,
};
export function classify(snippets: string[], stack: string[], main: string[] = []): Profile {
  const content = snippets
    .join(' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_./]/g, ' ')
    .toLowerCase();
  let best = 2,
    kind: Kind = 'Web project',
    reasons: string[] = [];
  for (const [label, rules] of ranking) {
    const hits = rules.filter(([, re]) => re.test(content));
    const score = hits.reduce((n, h) => n + (h[2] || 1), 0);
    if (score > best) {
      best = score;
      kind = label;
      reasons = hits.map((h) => h[0]);
    }
  }
  if (
    /\b(apparel|clothing|streetwear|garments?|t shirts?|tshirts?|shirts?|hoodies?|oversized tee|fashion|dresses|jeans|sneakers?|menswear|womenswear)\b/.test(
      content
    ) &&
    (kind === 'Online store' ||
      (best <= 3 && /\b(shop|collection|store|lookbook|brand)\b/.test(content)))
  ) {
    kind = 'Clothing store';
    reasons = best <= 2 ? ['Shop or collection'] : reasons;
    reasons.unshift('Apparel');
  }
  // A specific title is stronger evidence than mentions in bundled samples or documentation.
  if (main.length) {
    const title = classify(main, []);
    if (
      title.kind !== 'Web project' &&
      title.kind !== kind &&
      !(title.kind === 'Online store' && kind === 'Clothing store')
    ) {
      kind = title.kind;
      reasons = ['Page heading', ...title.reasons];
    }
  }
  return {
    kind,
    reasons,
    stack: [...new Set(stack)],
    signals: Object.keys(cues).filter((key) => cues[key].test(content)),
  };
}
