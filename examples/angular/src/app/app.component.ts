/**
 * Main App Component - Angular Examples
 *
 * This component serves as the navigation hub for all example components.
 * Shell styling (sidebar, home grid, content card) comes from the shared
 * stylesheet at examples/shared/example-shell.css — imported through
 * src/styles.scss — so all three example apps render an identical shell.
 */

import { Component, signal, effect, type Type } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import {
  KeySettingsComponent,
  KeySettingsOverlayComponent,
} from '../components/key-settings.component';

type ExampleView =
  | 'home'
  | 'basic'
  | 'presets'
  | 'directives'
  | 'validators'
  | 'checkout'
  | 'omise'
  | 'preview'
  | 'card-submit'
  | 'dark-theme'
  | 'corporate'
  | 'minimal'
  | 'flip-card'
  | 'country-dropdown';

interface ExampleEntry {
  id: ExampleView;
  title: string;
  description: string;
}

// One dynamic import per view: each demo module — and, through it, the
// library bindings it needs — is fetched the first time the view is opened,
// so the initial bundle carries only the shell and the key-settings menu.
// The three theme views share one module, hence one chunk between them.
const viewLoaders: Record<
  Exclude<ExampleView, 'home'>,
  () => Promise<Type<any>>
> = {
  basic: () =>
    import('../components/basic-card-form.component').then(
      (m) => m.BasicCardFormComponent,
    ),
  presets: () =>
    import('../components/form-with-presets.component').then(
      (m) => m.FormWithPresetsComponent,
    ),
  directives: () =>
    import('../components/directives-demo.component').then(
      (m) => m.DirectivesDemoComponent,
    ),
  validators: () =>
    import('../components/custom-validators.component').then(
      (m) => m.CustomValidatorsComponent,
    ),
  checkout: () =>
    import('../components/multi-step-checkout.component').then(
      (m) => m.MultiStepCheckoutComponent,
    ),
  omise: () =>
    import('../components/with-omise-adapter.component').then(
      (m) => m.CardFormWithOmiseComponent,
    ),
  preview: () =>
    import('../components/with-card-preview.component').then(
      (m) => m.CardFormWithLivePreviewComponent,
    ),
  'card-submit': () =>
    import('../components/card-submit-demo.component').then(
      (m) => m.CardSubmitDemoComponent,
    ),
  'dark-theme': () =>
    import('../components/with-custom-styling.component').then(
      (m) => m.DarkThemeCardFormComponent,
    ),
  corporate: () =>
    import('../components/with-custom-styling.component').then(
      (m) => m.CorporateCardFormComponent,
    ),
  minimal: () =>
    import('../components/with-custom-styling.component').then(
      (m) => m.MinimalCardFormComponent,
    ),
  'flip-card': () =>
    import('../components/flip-card-demo.component').then(
      (m) => m.FlipCardDemoComponent,
    ),
  'country-dropdown': () =>
    import('../components/country-dropdown-demo.component').then(
      (m) => m.CountryDropdownDemoComponent,
    ),
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    NgComponentOutlet,
    KeySettingsComponent,
    KeySettingsOverlayComponent,
  ],
  template: `
    <div class="shell-container">
      <aside class="shell-sidebar">
        <div class="shell-sidebar-header">
          <h1>Card Form</h1>
          <p>Angular Examples</p>
        </div>
        <nav class="shell-nav">
          @for (item of navItems(); track item.id) {
            <button
              class="shell-nav-button"
              [class.active]="currentView() === item.id"
              [attr.aria-current]="currentView() === item.id ? 'page' : null"
              (click)="currentView.set(item.id)"
            >
              {{ item.label }}
            </button>
          }
        </nav>
        <app-key-settings />
      </aside>
      <main class="shell-main">
        @if (currentView() === 'home') {
          <div class="shell-content">
            <div class="shell-header">
              <h2>Card Form Examples</h2>
              <p>
                Explore different ways to integrate the card form library in
                your Angular applications.
              </p>
            </div>
            @for (group of exampleGroups(); track group.category) {
              <div class="shell-category-group">
                <h3 class="shell-category-title">{{ group.category }}</h3>
                <div class="shell-grid">
                  @for (example of group.items; track example.id) {
                    <div
                      class="shell-card"
                      role="button"
                      tabindex="0"
                      (click)="currentView.set(example.id)"
                      (keydown.enter)="currentView.set(example.id)"
                      (keydown.space)="$event.preventDefault(); currentView.set(example.id)"
                    >
                      <h3>{{ example.title }}</h3>
                      <p>{{ example.description }}</p>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }
        @if (currentView() !== 'home') {
          <div class="shell-content">
            <div class="shell-content-card">
              @if (viewLoading()) {
                <div
                  role="status"
                  aria-live="polite"
                  style="
                    min-height: 24rem;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: var(--text-secondary);
                    font-size: 13px;
                  "
                >
                  Loading example…
                </div>
              } @else if (viewComponent(); as view) {
                <ng-container [ngComponentOutlet]="view" />
              }
            </div>
          </div>
        }
      </main>
    </div>
    <!-- Root-level (outside .shell-container) so the fixed backdrop covers
         the viewport instead of being trapped by the sidebar's
         backdrop-filter. The trigger button stays in the sidebar above. -->
    <app-key-settings-overlay />
  `,
})
export class AppComponent {
  currentView = signal<ExampleView>('home');

  // Lazily resolved component for the active view: null while its chunk is
  // in flight (or on the home view), so the placeholder owns the content
  // card until the demo is ready to mount.
  viewComponent = signal<Type<any> | null>(null);
  viewLoading = signal(false);

  // Navigation generation: a chunk resolving after a later navigation must
  // not publish its component over the newer view's.
  private loadGeneration = 0;

  constructor() {
    effect(() => {
      const view = this.currentView();
      const generation = ++this.loadGeneration;
      this.viewComponent.set(null);
      if (view === 'home') {
        this.viewLoading.set(false);
        return;
      }
      this.viewLoading.set(true);
      viewLoaders[view]().then((component) => {
        if (generation !== this.loadGeneration) return;
        this.viewComponent.set(component);
        this.viewLoading.set(false);
      });
    });
  }

  navItems = signal([
    { id: 'home' as const, label: 'Intro' },
    { id: 'basic' as const, label: 'Basic Form' },
    { id: 'presets' as const, label: 'Presets' },
    { id: 'directives' as const, label: 'Directives' },
    { id: 'validators' as const, label: 'Validators' },
    { id: 'checkout' as const, label: 'Multi-Step' },
    { id: 'preview' as const, label: 'Live Preview' },
    { id: 'card-submit' as const, label: 'CardSubmit Service' },
    { id: 'omise' as const, label: 'Omise Adapter' },
    { id: 'dark-theme' as const, label: 'Dark Theme' },
    { id: 'corporate' as const, label: 'Corporate' },
    { id: 'minimal' as const, label: 'Minimal' },
    { id: 'flip-card' as const, label: 'Flip Card' },
    { id: 'country-dropdown' as const, label: 'Country Dropdown' },
  ]);

  // Same categories, order, titles, and descriptions as the React example's
  // exampleGroups (examples/react/main.jsx) so the home pages match.
  exampleGroups = signal<{ category: string; items: ExampleEntry[] }[]>([
    {
      category: 'Basic',
      items: [
        {
          id: 'basic',
          title: 'Basic Card Form',
          description:
            'Quick start with pre-built form group and minimal configuration.',
        },
      ],
    },
    {
      category: 'Forms',
      items: [
        {
          id: 'presets',
          title: 'Form with Presets',
          description:
            'Experiment with billing, contact, and US cardholder presets.',
        },
        {
          id: 'directives',
          title: 'Directives Demo',
          description: 'Individual directives for custom form layouts.',
        },
        {
          id: 'validators',
          title: 'Custom Validators',
          description:
            'Built-in and custom validation logic for payment forms.',
        },
      ],
    },
    {
      category: 'Features',
      items: [
        {
          id: 'preview',
          title: 'Live Card Preview',
          description: 'Real-time card preview as users enter details.',
        },
        {
          id: 'flip-card',
          title: 'Flip Card Demo',
          description:
            'Interactive 3D flip card animation with brand detection.',
        },
        {
          id: 'country-dropdown',
          title: 'Country Dropdown',
          description: 'Searchable country selection with flags and dial codes.',
        },
        {
          id: 'card-submit',
          title: 'CardSubmit Service',
          description:
            'Injection-token based submit service: gateway + callbacks in, states out — composes with any reactive form.',
        },
      ],
    },
    {
      category: 'Adapters',
      items: [
        {
          id: 'omise',
          title: 'Omise Adapter',
          description: 'Integration with Omise payment gateway.',
        },
      ],
    },
    {
      category: 'Checkout',
      items: [
        {
          id: 'checkout',
          title: 'Multi-Step Checkout',
          description: 'Complete checkout flow with cart, shipping, and payment.',
        },
      ],
    },
    {
      category: 'Themes',
      items: [
        {
          id: 'dark-theme',
          title: 'Dark Theme',
          description: 'Dark mode support for modern applications.',
        },
        {
          id: 'corporate',
          title: 'Corporate Theme',
          description:
            'Enterprise-style payment form with security indicators.',
        },
        {
          id: 'minimal',
          title: 'Minimal Theme',
          description: 'Clean design with focus on simplicity.',
        },
      ],
    },
  ]);
}
