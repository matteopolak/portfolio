<div
  class="project-demo-loading"
  data-project-demo-loading
  data-state="loading"
  aria-live="polite"
>
  <div
    class="project-demo-loading__balloon"
    data-project-demo-loading-progress
    role="progressbar"
    aria-label="Loading demo"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow="0"
  >
    <svg viewBox="0 0 48 72" aria-hidden="true">
      <path d="M24 53c-3 6 4 8 0 17" />
      <path
        d="M24 2c11 0 19 9 19 21 0 14-10 25-19 27C15 48 5 37 5 23 5 11 13 2 24 2Zm-4 51 4-4 4 4Z"
      />
      <path d="M13 21c0-6 3-10 8-12" />
    </svg>
  </div>
  <p data-project-demo-loading-label>Loading demo…</p>
</div>

<style>
  .project-demo-loading {
    position: absolute;
    z-index: 3;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.85rem;
    padding: 1.5rem;
    /* Follow the rounded frame it covers (demo panel, playground embed). */
    border-radius: inherit;
    color: var(--ink);
    background: var(--paper);
    text-align: center;
    transition:
      opacity 180ms ease,
      visibility 180ms ease;
  }

  :global([data-project-demo][data-demo-state='ready']) .project-demo-loading,
  :global([data-playground-page][data-demo-state='ready'])
    .project-demo-loading,
  :global([data-playground-embed-stage][data-demo-state='ready'])
    .project-demo-loading {
    visibility: hidden;
    opacity: 0;
    pointer-events: none;
  }

  .project-demo-loading__balloon svg {
    display: block;
    width: 3.4rem;
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-linecap: round;
    transform-origin: 50% 100%;
    animation: project-demo-bob 2.4s ease-in-out infinite alternate;
  }

  .project-demo-loading__balloon path:nth-child(2) {
    fill: var(--accent-1);
    stroke: none;
  }

  .project-demo-loading__balloon path:nth-child(3) {
    stroke: #fff;
    stroke-width: 3;
  }

  @keyframes project-demo-bob {
    from {
      transform: translateY(3px) rotate(-5deg);
    }
    to {
      transform: translateY(-3px) rotate(5deg);
    }
  }

  .project-demo-loading p {
    min-height: 1.25em;
    margin: 0;
    color: color-mix(in oklch, var(--ink), transparent 28%);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .project-demo-loading p :global(code) {
    display: inline-block;
    padding: 0.08rem 0.28rem;
    border: 1px solid color-mix(in oklch, var(--ink), transparent 68%);
    border-radius: var(--radius-xs);
    color: var(--ink);
    background: color-mix(in oklch, var(--ink), transparent 93%);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.9em;
    font-weight: 650;
    line-height: 1.35;
  }

  @media (prefers-reduced-motion: reduce) {
    .project-demo-loading {
      transition: none;
    }

    .project-demo-loading__balloon svg {
      animation: none;
    }
  }
</style>
