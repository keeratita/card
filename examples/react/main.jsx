import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
// The library stylesheet, imported exactly as the docs instruct, so the demo
// proves `@keeratita/card/vanilla/styles.css` resolves and styles the
// components. This example deliberately keeps no copy of it: every component
// rule comes from the published stylesheet.
import '@keeratita/card/vanilla/styles.css';
// Shared example shell (design tokens + sidebar/home/content-card layout) —
// the single source of truth for the demo shell, identical across the
// vanilla, React, and Angular examples. The library renders its own
// Refined Glass atmosphere inside the shell; the shell no longer restyles
// the library's preview.
import '../shared/example-shell.css';
import { BasicCardForm } from './src/basic/basic-card-form';
import { CustomFormWithPresets } from './src/forms/custom-form-with-presets';
import { FormWithCustomValidation } from './src/forms/form-with-custom-validation';
import { MultiStepCheckout } from './src/checkout/multi-step-checkout';
import { ModalCheckout } from './src/checkout/modal-checkout';
import { CardFormWithLivePreview } from './src/features/with-card-preview';
import { CardFormWithOmiseAdapter } from './src/adapters/with-omise-adapter';
import { DirectivesDemo } from './src/features/with-directives';
import { DarkThemeCardForm } from './src/themes/dark-theme';
import { CorporateCardForm } from './src/themes/corporate';
import { GradientCardForm } from './src/themes/gradient-theme';
import { MinimalCardForm } from './src/themes/minimal-theme';
import { RefinedGlassTheme } from './src/themes/refined-glass';
import { FlipCardDemo } from './src/features/flip-card-demo';
import { CountryDropdownDemo } from './src/features/country-dropdown-demo';
import { KeySettingsMenu } from './src/shared/key-settings';

const examples = {
  basic: BasicCardForm,
  presets: CustomFormWithPresets,
  validators: FormWithCustomValidation,
  checkout: MultiStepCheckout,
  modal: ModalCheckout,
  preview: CardFormWithLivePreview,
  omise: CardFormWithOmiseAdapter,
  directives: DirectivesDemo,
  'dark-theme': DarkThemeCardForm,
  corporate: CorporateCardForm,
  gradient: GradientCardForm,
  minimal: MinimalCardForm,
  'refined-glass': RefinedGlassTheme,
  'flip-card': FlipCardDemo,
  'country-dropdown': CountryDropdownDemo,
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
      { id: 'gradient', title: 'Gradient Theme', description: 'Modern gradient background with clean styling.' },
      { id: 'minimal', title: 'Minimal Theme', description: 'Clean design with focus on simplicity.' },
      { id: 'refined-glass', title: 'Refined Glass (token-themed)', description: "The library's own CardForm restyled by one class — .kg-theme-light overrides the --kg-* token set." },
    ],
  },
];

function App() {
  const [currentView, setCurrentView] = useState(() => window.location.hash.slice(1) || 'home');

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentView(window.location.hash.slice(1) || 'home');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Update active nav button on hash change
  useEffect(() => {
    const buttons = document.querySelectorAll('.shell-nav .shell-nav-button');
    buttons.forEach(btn => {
      const active = btn.dataset.example === currentView;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }, [currentView]);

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

  const ExampleComponent = examples[currentView] || BasicCardForm;

  return (
    <div className="shell-content">
      <div className="shell-content-card">
        <ExampleComponent />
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
