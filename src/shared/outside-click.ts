/**
 * Outside-click close policy shared by the vanilla, React, and Angular
 * country comboboxes. Each binding keeps its own listener mechanics
 * (vanilla: capture-phase document click while open; React: a document
 * mousedown effect; Angular: a host `document:click` listener) — only the
 * decision logic lives here, so the three cannot drift apart.
 *
 * DOM-dependent and framework-agnostic: this tier is not exported from
 * any package entry point.
 */

/**
 * True when `target` landed outside every region the widget owns.
 *
 * Bindings pass their container plus — when the dropdown panel is rendered
 * outside the container's DOM subtree — the panel itself (vanilla appends
 * its dropdown to `document.body`; the React and Angular dropdowns live
 * inside the container, so those pass the container alone).
 *
 * Nullish regions are skipped. When no region is mounted at all the click
 * is never outside: a widget that is not on screen must not be dismissed
 * by clicks it cannot attribute to itself (the React effect's ref guard).
 */
export function isOutsideClick(
  target: Node | null,
  regions: ReadonlyArray<Element | null | undefined>,
): boolean {
  let mounted = false;
  for (const region of regions) {
    if (!region) continue;
    mounted = true;
    if (region.contains(target)) return false;
  }
  return mounted;
}

/**
 * The focus-return rule shared by every close path in the three bindings:
 * when the focused element sits inside the widget's list region, closing
 * would unmount or hide it and drop focus to `<body>`, so the binding must
 * hand focus back to the trigger instead.
 *
 * `regions` are the elements whose subtree counts as "inside the list",
 * chosen per binding: vanilla passes only its dropdown panel (its trigger
 * sits outside that subtree, so a close with focus on the trigger leaves
 * focus where it is); the React and Angular bindings pass their
 * container/host, which wraps the list.
 */
export function focusWasInsideList(
  regions: ReadonlyArray<Element | null | undefined>,
  activeElement: Element | null,
): boolean {
  return regions.some(
    (region) => !!region && region.contains(activeElement),
  );
}
