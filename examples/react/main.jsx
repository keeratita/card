import React, { useState, useEffect, useMemo, lazy, Suspense, Component } from 'react';
import { createRoot } from 'react-dom/client';
// Imported exactly as the docs instruct, so the demo proves
// `@keeratita/card/vanilla/styles.css` resolves and styles the components;
// this example keeps no copy of it — every component rule comes from the
// published stylesheet.
import '@keeratita/card/vanilla/styles.css';
// Shared example shell (design tokens + sidebar/home/content-card layout) —
// the single source of truth for the demo shell, identical across the
// vanilla, React, and Angular examples.
import '../shared/example-shell.css';
// KeySettingsMenu stays eager: it is the sidebar's API-keys menu, present
// on every route, so a lazy chunk for it would add a request, not save bytes.
import { KeySettingsMenu } from './src/shared/key-settings';

// Each demo view is its own chunk: the module — and, through it, the
// library bindings it imports — is fetched the first time the route is
// opened. Every view module has a default export, so lazy() points straight
// at the dynamic import. These are import factories, not lazy components:
// React.lazy caches a rejected payload on the component it wraps, so
// remounting the same lazy instance after a failed import re-throws the
// cached rejection instead of re-fetching. App rebuilds the lazy component
// from the factory whenever the view or the retry counter changes, which
// re-invokes import() and genuinely retries the chunk fetch.
const exampleFactories = {
  basic: () => import('./src/basic/basic-card-form'),
  presets: () => import('./src/forms/custom-form-with-presets'),
  validators: () => import('./src/forms/form-with-custom-validation'),
  checkout: () => import('./src/checkout/multi-step-checkout'),
  modal: () => import('./src/checkout/modal-checkout'),
  preview: () => import('./src/features/with-card-preview'),
  omise: () => import('./src/adapters/with-omise-adapter'),
  directives: () => import('./src/features/with-directives'),
  'dark-theme': () => import('./src/themes/dark-theme'),
  corporate: () => import('./src/themes/corporate'),
  minimal: () => import('./src/themes/minimal-theme'),
  'refined-glass': () => import('./src/themes/refined-glass'),
  'flip-card': () => import('./src/features/flip-card-demo'),
  'country-dropdown': () => import('./src/features/country-dropdown-demo'),
};

const exampleGroups = [
  {
    category: 'Basic',
    items: [
      { id: 'basic', title: 'Basic Card Form', description: 'Quick start with pre-built form group and minimal configuration.' },
    ],
  },
  {
    category: 'Forms',
    items: [
      { id: 'presets', title: 'Form with Presets', description: 'Experiment with billing, contact, and US cardholder presets.' },
      { id: 'directives', title: 'Directives Demo', description: 'Individual directives for custom form layouts.' },
      { id: 'validators', title: 'Custom Validators', description: 'Built-in and custom validation logic for payment forms.' },
    ],
  },
  {
    category: 'Features',
    items: [
      { id: 'preview', title: 'Live Card Preview', description: 'Real-time card preview as users enter details.' },
      { id: 'flip-card', title: 'Flip Card Demo', description: 'Interactive 3D flip card animation with brand detection.' },
      { id: 'country-dropdown', title: 'Country Dropdown', description: 'Searchable country selection with flags and dial codes.' },
    ],
  },
  {
    category: 'Adapters',
    items: [
      { id: 'omise', title: 'Omise Adapter', description: 'Integration with Omise payment gateway.' },
    ],
  },
  {
    category: 'Checkout',
    items: [
      { id: 'checkout', title: 'Multi-Step Checkout', description: 'Complete checkout flow with cart, shipping, and payment.' },
      { id: 'modal', title: 'Modal Checkout', description: 'Payment form inside a modal dialog.' },
    ],
  },
  {
    category: 'Themes',
    items: [
      { id: 'dark-theme', title: 'Dark Theme', description: 'Dark mode support for modern applications.' },
      { id: 'corporate', title: 'Corporate Theme', description: 'Enterprise-style payment form with security indicators.' },
      { id: 'minimal', title: 'Minimal Theme', description: 'Clean design with focus on simplicity.' },
      { id: 'refined-glass', title: 'Refined Glass (token-themed)', description: "The library's own CardForm restyled by one class — .kg-theme-light overrides the --kg-* token set." },
    ],
  },
];

// Suspense fallback for a view chunk in flight. Reserves roughly the height
// of a loaded demo so the content card does not collapse and re-expand;
// colors come from the shell's own tokens.
function ViewFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: 384,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-secondary)',
        fontSize: 13,
      }}
    >
      Loading example…
    </div>
  );
}

// Shown where a failed view would render: same min-height/centering
// conventions as ViewFallback so the content card does not jump. Retry calls
// back into App, which rebuilds the lazy component (fresh import attempt) and
// remounts the boundary (fresh error state).
function ViewError({ onRetry }) {
  return (
    <div
      role="status"
      style={{
        minHeight: 384,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        color: 'var(--text-secondary)',
        fontSize: 13,
      }}
    >
      <span>Example failed to load.</span>
      <button
        type="button"
        onClick={onRetry}
        style={{
          padding: '8px 16px',
          borderRadius: 8,
          border: '1px solid var(--border-color)',
          backgroundColor: 'transparent',
          color: 'var(--text-secondary)',
          fontSize: 13,
          fontWeight: 600,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        Retry
      </button>
    </div>
  );
}

// Catches render errors thrown by the lazy view — React.lazy re-throws a
// rejected chunk import (stale tab across a redeploy: content-hashed chunk
// 404; flaky mobile network) during render, which would otherwise unmount
// the root and blank the whole demo hub. App keys this boundary on
// (view, retry counter) so navigation or a Retry remounts it with the
// error state cleared.
class ViewErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Surface the underlying failure (e.g. the 404 URL of a stale hashed
    // chunk) for debugging; recovery is the Retry path, not this log.
    console.error('Example view chunk failed to load:', error);
  }

  render() {
    if (this.state.hasError) {
      return <ViewError onRetry={this.props.onRetry} />;
    }
    return this.props.children;
  }
}

function App() {
  const [currentView, setCurrentView] = useState(() => window.location.hash.slice(1) || 'home');
  // Bumped by ViewError's Retry: the useMemo below rebuilds the lazy
  // component (fresh import attempt) and the boundary key remounts the
  // boundary, clearing its caught-error state.
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentView(window.location.hash.slice(1) || 'home');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const buttons = document.querySelectorAll('.shell-nav .shell-nav-button');
    buttons.forEach(btn => {
      const active = btn.dataset.example === currentView;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }, [currentView]);

  // Rebuilt whenever the view or the retry counter changes: a fresh lazy
  // component per attempt, so Retry re-invokes the import factory instead
  // of re-throwing React's cached rejection for the failed chunk.
  const ExampleComponent = useMemo(
    () => lazy(exampleFactories[currentView] || exampleFactories.basic),
    [currentView, retryNonce],
  );

  if (currentView === 'home') {
    return (
      <div className="shell-content">
        <div className="shell-header">
          <h2>Card Form Examples</h2>
          <p>
            Explore different ways to integrate the card form library in your React applications.
          </p>
        </div>

        {exampleGroups.map((group) => (
          <div key={group.category} className="shell-category-group">
            <h3 className="shell-category-title">{group.category}</h3>
            <div className="shell-grid">
              {group.items.map((example) => (
                <div
                  key={example.id}
                  className="shell-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => (window.location.hash = example.id)}
                  onKeyDown={(e) => {
                    // role="button" divs owe keyboard users Enter/Space.
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      window.location.hash = example.id;
                    }
                  }}
                >
                  <h3>{example.title}</h3>
                  <p>{example.description}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="shell-content">
      <div className="shell-content-card">
        <ViewErrorBoundary
          key={`${currentView}:${retryNonce}`}
          onRetry={() => setRetryNonce((n) => n + 1)}
        >
          <Suspense fallback={<ViewFallback />}>
            <ExampleComponent />
          </Suspense>
        </ViewErrorBoundary>
      </div>
    </div>
  );
}

const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);

// The sidebar is static markup in index.html, so the ⚙️ API Keys menu
// (shared localStorage contract, see shared/demo-keys.ts) gets its own
// small root slotted below the nav.
const keySettingsMount = document.getElementById('key-settings-mount');
if (keySettingsMount) {
  createRoot(keySettingsMount).render(<KeySettingsMenu />);
}
