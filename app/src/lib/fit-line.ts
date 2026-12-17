// Keeps a short text on one line: shrinks it, as little as needed, down to `min` px; below that it may wrap.

export const LINE = { usual: 13.5, min: 10.5, step: 0.5 };

/** The largest size from `usual` down to `min` at which `wide(size)` fits in `room`. `wide` is the text's width at that size. */
export function lineSize(room: number, wide: (size: number) => number, { usual, min, step } = LINE): number {
  let size = usual;
  while (size > min && wide(size) > room) size -= step;
  return size;
}

/** Svelte action: `use:fitLine={text}`. Measures again when the text or the width changes. */
export function fitLine(node: HTMLElement, _text?: unknown) {
  const fit = () => {
    node.style.whiteSpace = 'nowrap';
    node.style.fontSize = `${lineSize(node.clientWidth, (size) => { node.style.fontSize = `${size}px`; return node.scrollWidth; })}px`;
    if (node.scrollWidth > node.clientWidth) node.style.whiteSpace = 'normal'; // still too long at the smallest: wrap
  };
  fit();
  const watch = new ResizeObserver(fit);
  watch.observe(node);
  return { update: fit, destroy: () => watch.disconnect() };
}
