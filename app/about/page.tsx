import Link from 'next/link';
import { Code2, LayoutDashboard, BookOpen } from 'lucide-react';
export const metadata = { title: 'About' };
export default function About() {
  return (
    <div className="wrap section about">
      <div className="kicker">
        <Code2 size={18} />
        JAS Studios
      </div>
      <h1>About VIBECODRR</h1>
      <div className="prose">
        <section>
          <p>
            A missing image, a broken import or a form without a label can hide in an otherwise polished
            site. VIBECODRR shows you where to look and gives you a concrete next step.
          </p>
          <p>
            The project is free under the MIT license. There are no report locks, credits, subscriptions,
            or mandatory accounts.
          </p>
        </section>
        <section>
          <h2>What this edition covers</h2>
          <p>
            Inspect local source files, review one public HTML page, track release decisions and draft
            configuration files. Use the local AI option for general guidance. An MCP client can read a
            selected release checklist.
          </p>
          <p>
            VIBECODRR is an independent JAS Studios project. Its static checks can miss runtime bugs. It
            does not certify security or modify your source.
          </p>
          <div className="actions">
            <Link href="/" className="btn primary">
              <LayoutDashboard size={18} />
              Open inspector
            </Link>
            <Link href="/guide" className="btn outline">
              <BookOpen size={18} />
              Read the docs
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
