import { parse, type DefaultTreeAdapterMap } from 'parse5';
import type { Check, Group, Level } from './model';
type Node = DefaultTreeAdapterMap['node'];
type El = DefaultTreeAdapterMap['element'];
function attr(el: El, key: string) {
  return el.attrs.find((a) => a.name === key)?.value;
}
function containsText(el: El) {
  const stack: Node[] = [el];
  while (stack.length) {
    const n = stack.pop()!;
    if ('value' in n && n.value.trim()) return true;
    if (
      'tagName' in n &&
      (attr(n, 'aria-label')?.trim() || attr(n, 'aria-labelledby')?.trim() || attr(n, 'alt')?.trim())
    )
      return true;
    if ('childNodes' in n) for (const child of n.childNodes) stack.push(child);
  }
  return false;
}
export function html(path: string, source: string, ctx: Check, live = false) {
  const ids = new Set<string>(),
    labels = new Set<string>(),
    inputs: El[] = [],
    snippets: string[] = [],
    titles: string[] = [],
    fragments: { id: string; line: number }[] = [];
  const issue = (group: Group, title: string, fix: string, line = 1, level: Level = 'Warning') =>
    ctx.add({ path, group, level, title, fix, line });
  const document = parse(source, {
    sourceCodeLocationInfo: true,
    onParseError: (e) => {
      if (
        [
          'duplicate-attribute',
          'eof-in-tag',
          'eof-in-comment',
          'missing-attribute-value',
          'missing-end-tag-name',
        ].includes(e.code)
      )
        issue(
          'Code',
          'HTML • ' + e.code.replaceAll('-', ' '),
          'Check the markup at this line for missing delimiters or repeated attributes.',
          e.startLine,
          'Error'
        );
    },
  });
  const stack: Node[] = [document];
  let title = false,
    lang = false,
    viewport = false,
    h1 = false,
    description = false,
    base = false,
    scripted = false,
    heading = 0,
    count = 0;
  const refs: { id: string; line: number }[] = [];
  while (stack.length) {
    const node = stack.pop()!;
    if (++count > 100000) throw Error('This HTML document is too complex. Try a smaller page.');
    if ('childNodes' in node)
      for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
    if (
      'value' in node &&
      node.parentNode &&
      'tagName' in node.parentNode &&
      !['script', 'style', 'noscript'].includes(node.parentNode.tagName)
    )
      snippets.push(node.value);
    if (
      'value' in node &&
      node.parentNode &&
      'tagName' in node.parentNode &&
      ['title', 'h1'].includes(node.parentNode.tagName)
    )
      titles.push(node.value);
    if (!('tagName' in node)) continue;
    const tag = node.tagName,
      get = (name: string) => attr(node, name),
      line = node.sourceCodeLocation?.startLine || 1;
    if (tag === 'base' && get('href')) base = true;
    if (tag === 'script') {
      scripted = true;
      if (
        !live &&
        !get('src') &&
        ['', 'module', 'text/javascript', 'application/javascript'].includes(
          get('type')?.toLowerCase() || ''
        )
      ) {
        const content = node.childNodes.find((c) => 'value' in c);
        if (content && 'value' in content)
          ctx.inline?.(path, content.value, node.sourceCodeLocation?.startTag?.endLine || line);
      }
    }
    if (tag === 'title' && node.namespaceURI === 'http://www.w3.org/1999/xhtml' && containsText(node))
      title = true;
    if (tag === 'html' && get('lang')?.trim()) lang = true;
    if (tag === 'meta' && get('content')?.trim()) {
      const name = get('name')?.toLowerCase();
      if (name === 'viewport') viewport = true;
      if (name === 'description') {
        description = true;
        snippets.push(get('content')!);
      }
    }
    if (
      tag === 'meta' &&
      get('name')?.toLowerCase() === 'viewport' &&
      /user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0+)?(?:,|\s|$)/i.test(
        get('content') || ''
      )
    )
      issue(
        'Accessibility',
        'Page may restrict zoom',
        'Allow pinch zoom and verify text at 200% magnification.',
        line
      );
    if (/^h[1-6]$/.test(tag)) {
      const depth = Number(tag[1]);
      if (heading && depth > heading + 1)
        issue(
          'Accessibility',
          'Heading level skipped',
          'Use a logical heading order and check the screen reader outline.',
          line,
          'Suggestion'
        );
      heading = depth;
      if (!containsText(node))
        issue(
          'Accessibility',
          'Empty heading',
          'Give this heading a meaningful label or verify it after rendering.',
          line
        );
    }
    if (tag === 'h1') h1 = true;
    if (tag === 'iframe' && !get('title')?.trim() && !get('aria-label'))
      issue(
        'Accessibility',
        'Frame needs a title',
        'Name the embedded content with a concise title.',
        line
      );
    if (tag === 'img' && get('loading') === 'lazy' && (!get('width') || !get('height')))
      issue(
        'Performance',
        'Reserve space for a lazy image',
        'Set intrinsic width and height or a CSS aspect ratio to prevent layout shifts.',
        line,
        'Suggestion'
      );
    if (tag === 'video' && get('autoplay') !== undefined && get('preload') !== 'none')
      issue(
        'Performance',
        'Review autoplay video',
        'Measure initial network use on mobile and offer a poster or a play button when appropriate.',
        line,
        'Suggestion'
      );
    if (
      tag === 'input' &&
      ['password', 'email', 'tel'].includes(get('type')?.toLowerCase() || '') &&
      get('name') &&
      !get('form')
    ) {
      let parent = node.parentNode;
      while (parent && 'tagName' in parent && parent.tagName !== 'form') parent = parent.parentNode;
      if (
        parent &&
        'tagName' in parent &&
        parent.tagName === 'form' &&
        (attr(parent, 'method') || 'get').toLowerCase() === 'get'
      )
        issue(
          'Privacy',
          'Review personal data in a GET form',
          'Default form submission can put personal details in URLs and browser history. Verify the actual handler with test data and use HTTPS POST for private fields.',
          line
        );
    }
    for (const key of ['aria-labelledby', 'aria-describedby'])
      for (const id of (get(key) || '').split(/\s+/)) if (id) refs.push({ id, line });
    if (tag === 'canvas') snippets.push('canvas');
    const id = get('id');
    if (id) {
      if (ids.has(id))
        issue(
          'Navigation',
          'Repeated HTML ID',
          'Use a unique ID and update links and labels that refer to it.',
          line,
          'Error'
        );
      ids.add(id);
    }
    if (tag === 'label' && get('for')) labels.add(get('for')!);
    if (
      ['select', 'textarea', 'input'].includes(tag) &&
      !['submit', 'hidden', 'image', 'reset', 'button'].includes(get('type')?.toLowerCase() || '')
    )
      inputs.push(node);
    if (tag === 'img' && get('alt') === undefined && get('aria-hidden') !== 'true')
      issue(
        'Accessibility',
        'Image has no alt attribute',
        'Describe the image for screen readers. Use alt="" for a purely decorative image.',
        line
      );
    if (['button', 'a'].includes(tag) && !containsText(node) && !get('title') && !get('aria-hidden'))
      issue(
        'Accessibility',
        tag === 'button' ? 'Button needs a name' : 'Link needs a name',
        'Add descriptive text or an accessible label that explains the action.',
        line
      );
    if (tag === 'a') {
      const href = get('href')?.trim();
      if ((href === '#' || href === '') && !get('onclick'))
        issue(
          'Navigation',
          'Placeholder link',
          'Point this link at a destination or use a button for an action.',
          line
        );
      if (href?.startsWith('#') && href.length > 1 && !href.startsWith('#/'))
        fragments.push({ id: href.slice(1), line });
    }
    if (!live && !base) {
      for (const key of ['src', 'href', 'poster']) {
        const ref = get(key);
        if (
          !ref ||
          !['img', 'video', 'audio', 'source', 'script', 'a', 'link', 'track', 'iframe'].includes(tag)
        )
          continue;
        if (tag === 'link' && !/stylesheet|icon|preload|manifest/i.test(get('rel') || '')) continue;
        ctx.reference(
          path,
          ref,
          node.sourceCodeLocation?.attrs?.[key]?.startLine || line,
          tag === 'a' ? 'link' : 'asset'
        );
      }
    }
  }
  for (const ref of refs)
    if (!ids.has(ref.id))
      issue(
        'Accessibility',
        'Accessibility label target is missing',
        'Match each referenced accessibility ID to an existing element. Verify dynamic labels in the running app.',
        ref.line
      );
  for (const node of inputs) {
    if (attr(node, 'aria-label') || attr(node, 'aria-labelledby') || labels.has(attr(node, 'id') || ''))
      continue;
    let parent = node.parentNode;
    while (parent && 'tagName' in parent && parent.tagName !== 'label') parent = parent.parentNode;
    if (!(parent && 'tagName' in parent && parent.tagName === 'label'))
      issue(
        'Accessibility',
        'Form field may be unlabelled',
        'Connect a visible label to the field using matching for and id values.',
        node.sourceCodeLocation?.startLine
      );
  }
  if (!base)
    for (const { id, line } of fragments) {
      let decoded = id;
      try {
        decoded = decodeURIComponent(id);
      } catch {}
      if (!ids.has(decoded) && decoded.toLowerCase() !== 'top')
        issue(
          'Navigation',
          'Section link has no matching ID',
          'Check the text after # and add that ID to the intended section. Verify dynamic anchors in your browser.',
          line
        );
    }
  if (!title)
    issue(
      'Page essentials',
      'Page title is missing',
      'Write a descriptive title inside the head element.'
    );
  if (!lang)
    issue(
      'Accessibility',
      'Document language is missing',
      'Set the lang attribute on the html element, for example lang="en".'
    );
  if (!viewport)
    issue(
      'Page essentials',
      'Mobile viewport is missing',
      'Add a viewport meta tag with width=device-width and initial-scale=1.'
    );
  if (!h1)
    issue(
      'Accessibility',
      'Check the main heading',
      'Make sure a descriptive h1 appears after rendering.',
      1,
      'Suggestion'
    );
  if (!description)
    issue(
      'Page essentials',
      'Consider a page description',
      'Summarize this page in a short meta description if it is public.',
      1,
      'Suggestion'
    );
  return { snippets, titles, scripted, base };
}
