// The portable build shares pages and components with Next. Its server uses real page URLs.
import { createRoot } from 'react-dom/client';
import Home from '../../app/page';
import About from '../../app/about/page';
import Guide from '../../app/guide/page';
import { Nav, Footer } from '../web/components/Shell';
import { Workspace } from '../web/Workspace';
import { Tools } from '../web/Tools';
const query = new URLSearchParams(window.location.search);
function content() {
  switch (location.pathname) {
    case '/workspace':
      return <Workspace startNew={query.get('new') === '1'} />;
    case '/tools':
      return (
        <Tools
          initial={
            query.get('view') === 'environment'
              ? 'environment'
              : query.get('view') === 'headers'
                ? 'headers'
                : 'policy'
          }
        />
      );
    case '/about':
      return <About />;
    case '/guide':
      return <Guide />;
    default:
      return <Home />;
  }
}
function App() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main" tabIndex={-1}>
        {content()}
      </main>
      <Footer />
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
if (location.hash)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
  );
