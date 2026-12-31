import Link from 'next/link';
export const metadata = { title: 'Documentation' };
const sections = [
  ['inspector', 'Inspect a project'],
  ['first', 'Release desk'],
  ['reports', 'Save and compare'],
  ['tools', 'Configuration tools'],
  ['assistant', 'Local AI and MCP'],
  ['privacy', 'Privacy'],
  ['terms', 'Terms'],
  ['contribute', 'Contribute'],
];
export default function Guide() {
  return (
    <div className="wrap section">
      <div className="sectionHead">
        <h1>Documentation</h1>
        <p>Check project files, review a public page and track release decisions.</p>
      </div>
      <div className="guide">
        <nav className="panel" aria-label="Topics">
          {sections.map(([id, title]) => (
            <a key={id} href={'#' + id}>
              {title}
            </a>
          ))}
        </nav>
        <article className="prose">
          <section id="inspector">
            <h2>Inspect a project</h2>
            <p>
              Open the <Link href="/">Inspector</Link> and use <strong>Choose folder</strong> or{' '}
              <strong>Select ZIP</strong>. A location like <code>index.html:11:5</code> points to line
              11, column 5. The arrow points to the referenced file.
            </p>
            <p>
              Choose the folder containing your source and package.json or index.html. A browser may call
              folder selection an upload. File inspection runs in a worker on your device. It never runs
              the project. You can also use a standard, unencrypted ZIP of up to 100 MB.
            </p>
            <p>
              VIBECODRR checks static references, code syntax, selected type mismatches, JSON, HTML page
              essentials and accessibility clues. Filenames, dependencies and page text suggest a project
              type. Change the type to adjust the user journey suggestions. Missing evidence alone cannot
              prove that a feature is absent.
            </p>
            <p>
              Start with errors. Confirm the referenced path and fix it in your editor. Review warnings
              for framework conventions and generated files. Use <strong>New inspection</strong> and pick
              the same project by name and input method to compare locations.{' '}
              <strong>Recent scans</strong> holds up to six reports in this tab. Use{' '}
              <strong>Clear history</strong> or reload to remove them.
            </p>
            <p>
              Inspecting files works offline. The optional <strong>Website URL</strong> mode fetches one
              public HTTPS page you have permission to review. Paste the final address without a query or
              fragment. It reads only the initial HTML, up to 2 MB, without executing scripts, following
              links, loading assets or using your browser session. For a JavaScript-rendered site, prefer
              source files.
            </p>
            <p>
              Free HTTPS subdomains on Netlify, GitHub Pages, Vercel and similar hosts work with the same
              limits. In URL results, turn on <strong>Page monitoring</strong> to check the same address
              every five minutes while these results stay open. HTML can change for routine reasons.
              Browser alerts are optional.
            </p>
            <p>
              Use <strong>Security &amp; launch review</strong> for seven manual checks. Record what you
              tested, or create a test plan prompt for the items still open. A clean file scan leaves
              these decisions unchecked. The inspector measures media file sizes and response times
              without running the submitted app.
            </p>
            <p>
              Reports can include project names, paths and reference targets. Review before sharing.
              Download Markdown or JSON, or choose Print to save a PDF using your browser. Use{' '}
              <strong>Copy AI prompt</strong> beside a finding for one issue. The button above the list
              combines all matching findings. Tick any checkboxes to include only your selection across
              filters. Choose <strong>Preview &amp; edit</strong> to review the request, remove private
              paths and copy it into an AI chat. These actions run locally.
            </p>
            <p>
              The inspector skips generated directories, common private configuration files, text over 1
              MB and unsupported file types. It reads up to 2,000 text files and 16 MB in total. See the
              scan coverage notes and the feature matrix in the ZIP for more limits. Always test the
              running app. VIBECODRR does not detect vulnerabilities, check credentials or certify a
              project.
            </p>
          </section>
          <section id="first">
            <h2>Your first review</h2>
            <p>
              Open the <Link href="/workspace">Release desk</Link>, create a project with a short alias,
              and give the release a label such as <code>v0.1</code>. You don’t need a website address,
              account, or repository.
            </p>
            <p>
              Choose a status for each decision. VIBECODRR saves changes to this computer as you work. If
              another tab edits the same draft first, refresh and review the latest version.
            </p>
            <dl>
              <dt className="pending">Pending</dt>
              <dd>You have not decided yet. The report stays incomplete.</dd>
              <dt className="confirmed">Confirmed</dt>
              <dd>You or your team made this decision.</dd>
              <dt className="followup">Follow up</dt>
              <dd>Someone still needs to take action.</dd>
              <dt className="skipped">Not applicable</dt>
              <dd>This decision does not apply to the release.</dd>
            </dl>
            <p>
              For example, after you confirm a release owner and flag the rollback plan for follow-up,
              the ring shows 2 of 12 answered. Only one is confirmed. Even 100% answered can include
              outstanding work.
            </p>
          </section>
          <section id="reports">
            <h2>Save and compare</h2>
            <p>
              You can import the twelve decisions from a VIBECODRR manual JSON report in the new project
              form. Use fresh project and release labels. Choose <strong>Save report</strong> to keep a
              dated copy. Return to the checklist, change a decision, then save again. In{' '}
              <strong>Reports</strong>, select the newer copy and pick an earlier one under{' '}
              <strong>Changes over time</strong>. Each comparison stays within one project.
            </p>
            <p>
              Choose <strong>New release</strong> for a blank draft. The previous version stays in
              Reports if it contains decisions. Renaming a project changes the active draft only.
            </p>
            <p>
              Use PDF or HTML for reading, Markdown for project notes, or JSON for other tools. SARIF
              records manual follow-ups without source locations. It may not display in a code-scanning
              viewer. <strong>Copy open items</strong> gives you a short handoff for your team. Check the
              names option only if you wish to share labels.
            </p>
          </section>
          <section id="tools">
            <h2>Configuration tools</h2>
            <p>
              <Link href="/tools?view=policy">Supabase policies</Link> drafts SQL for one fresh table.
              The column must contain the user’s non-null UUID. The default permits signed-in owners to
              read, add, and update their own rows. Deletion is off. Public reads expose every row and
              column, including the owner ID.
            </p>
            <p>
              The SQL changes grants on that table. It assumes no earlier policies, column grants, or
              custom roles. This template cannot account for existing rules, privileged access, anonymous
              accounts treated as authenticated, or sequence privileges. Review the entire draft with a
              developer in an isolated test project.
            </p>
            <p>
              <Link href="/tools?view=headers">Security headers</Link> creates a starting configuration
              for self-hosted static assets. Choose a hosting format and decide who can frame pages,
              whether forms can post to the same origin, and whether to allow embedded images. Review
              your scripts, styles, media, forms, and external services before adopting it.
            </p>
            <p>
              For Netlify, merge rules into the publish folder’s <code>_headers</code>. For Vercel, merge
              the headers entry into the project’s <code>vercel.json</code>. Keep any existing settings
              you still need. These drafts are never executed, published, or checked against a live site.
              The Environment tab offers blank server placeholders and ignore rules. It never reads your
              files.
            </p>
          </section>
          <section id="assistant">
            <h2>Local AI and MCP</h2>
            <p>
              In an inspection report, expand <strong>Local AI</strong>. <strong>Ask local AI</strong>{' '}
              sends the chosen project type and the first selected or matching issue category to local
              Ollama. It receives no source code or filenames. Its response is general advice and can
              contain mistakes. Use the copy button beside a finding for a specific editor prompt. You
              decide whether to share it.
            </p>
            <p>
              In the Release desk, save a report first. Under <strong>Local AI</strong>, choose a topic
              or a short summary. Install Ollama for Windows and run{' '}
              <code>ollama pull qwen2.5:1.5b</code>. After the model downloads, select{' '}
              <strong>Check model</strong> and <strong>Ask Ollama</strong>. The editor prompt also works
              without a model.
            </p>
            <p>
              VIBECODRR calculates the counts and picks the first open topic. Only built-in wording for
              that topic reaches Ollama. AI replies can be inaccurate. They are shown as text, never
              automatically run or applied.
            </p>
            <p>
              For read-only editor access, open <strong>MCP setup</strong>, select your editor format and
              choose <strong>Show local configuration</strong>. Merge the entry into private user
              settings and enable it. Ask your editor to call <code>vibecodrr_summary</code>. See
              docs/INTEGRATIONS.md in the ZIP.
            </p>
            <p>
              Each configuration holds a fixed copy of the twelve decisions and your local paths. Keep it
              private. Your editor may forward replies to its provider. Remove the entry and restart the
              editor to stop future access. Deleting a report cannot remove earlier copies.
            </p>
          </section>
          <section id="privacy">
            <h2>Privacy</h2>
            <p>
              Project aliases, release labels, decisions, and timestamps are stored in a local SQLite
              file. Theme and animation choices stay in this browser. Configuration drafts and scan
              history are held in memory. There is no cloud sync or analytics service. Only enter
              non-sensitive names. The database, clipboard, and downloaded files are not encrypted by
              VIBECODRR.
            </p>
            <p>
              Use the trash icon beside a project and confirm deletion to remove the local project and
              its reports. Delete any previous exports and backups separately. Other people who can use
              the computer may be able to read the records.
            </p>
          </section>
          <section id="terms">
            <h2>Terms</h2>
            <p>
              This local edition is distributed under the MIT license in the source package. Use it to
              document your own decisions. A completed checklist is a personal record, with no
              independent verification or security guarantee. Review all proposed settings before use.
            </p>
          </section>
          <section id="contribute">
            <h2>Contribute</h2>
            <p>
              The source package includes the development guide, contribution rules, and a test suite.
              Run <code>npm run verify</code> in the project folder. Use fictional labels in test cases.
              Include a small reproducible example and the tests you ran when submitting a change.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
