<script lang="ts">
  import { onMount } from 'svelte';
  import {
    registerWorkspaceChrome,
    type RunState,
    type WorkspaceChrome,
    type WorkspaceChromeHandlers,
    type WorkspacePane,
  } from '../../lib/workspace-chrome';
  import ProjectDemoLoading from './ProjectDemoLoading.svelte';
  import { isApple } from '../../lib/platform.ts';

  interface Props {
    language: 'jai' | 'quasi' | 'baerscript';
    label: string;
    starter?: string;
    files?: boolean;
    enabled?: boolean;
    revision?: string;
    /** Full-page playground route the embed and modal link to. */
    page?: string;
    /** Compiler version shown next to the revision's short hash. */
    version?: string;
    /**
     * `modal` (inside a demo dialog), `page` (a /playground route) or
     * `embed` (a blog post's `<Playground>`, which links out to the full page).
     */
    mode?: 'modal' | 'page' | 'embed';
  }

  const {
    language,
    label,
    starter = '',
    files = false,
    enabled = true,
    revision = '',
    page = `/playground/${language}`,
    version = '',
    mode = 'modal',
  }: Props = $props();

  let panel: HTMLElement | undefined;

  // The header and the narrow-screen tabs are driven by the runtime through
  // the `WorkspaceChrome` registered below (see lib/workspace-chrome.ts).
  let status = $state('');
  let retryVisible = $state(false);
  let run = $state<RunState>({ disabled: true, running: false });
  let pane = $state<WorkspacePane>('code');

  // Arrow keys / Home / End move between the panel tabs (roving tabindex).
  const onPaneTabKeydown = (event: KeyboardEvent) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const tabs = [
      ...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-pane-tab]'
      ),
    ];
    const current = tabs.findIndex((tab) => tab === document.activeElement);
    if (current < 0) return;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) %
            tabs.length;
    event.preventDefault();
    chrome.setPane(tabs[next].dataset.paneTab as WorkspacePane);
    tabs[next].focus();
  };
  let outputUnread = $state(false);
  let shortcut = $state('Ctrl↵');
  let formatShortcut = $state('Shift+Alt+F');
  let handlers: WorkspaceChromeHandlers = {};

  const chrome: WorkspaceChrome = {
    setStatus: (text) => (status = text),
    getStatus: () => status,
    setRetryVisible: (visible) => (retryVisible = visible),
    isRetryVisible: () => retryVisible,
    setRun: (state) => (run = { ...state }),
    getRun: () => run,
    setPane: (next) => {
      pane = next;
      if (next === 'output') outputUnread = false;
    },
    getPane: () => pane,
    setOutputUnread: (unread) => (outputUnread = unread),
    setHandlers: (next) => {
      handlers = { ...handlers, ...next };
    },
    triggerRun: () => {
      if (!run.disabled) handlers.run?.();
    },
  };

  onMount(() => {
    const mac = isApple();
    shortcut = mac ? '⌘↵' : 'Ctrl↵';
    formatShortcut = mac ? '⇧⌥F' : 'Shift+Alt+F';
    return registerWorkspaceChrome(panel!, chrome);
  });
</script>

<section
  bind:this={panel}
  class="ide ide--{language}"
  class:ide--single={!files}
  class:ide--page={mode !== 'modal'}
  data-code-workspace
  data-code-language={language}
  data-code-starter={starter}
  data-jai-revision={revision}
  data-jai-enabled={String(enabled)}
  data-pane={pane}
  data-output-unread={outputUnread ? 'true' : undefined}
  data-left-dock={files ? '' : undefined}
  data-code-fullscreen-target
  data-project-demo-scroll
  aria-label="{label} code editor"
>
  <header class="ide-bar">
    <!-- Sits in the gap above the file tree when it is docked left. -->
    {#if language === 'jai' && revision}
      <a
        class="ide-build"
        href="https://github.com/matteopolak/jacket/commit/{revision}"
        target="_blank"
        rel="noopener"
        title="Compiler build {revision}"
        >jacket {version ? `${version} · ` : ''}{revision.slice(0, 7)}</a
      >
    {/if}
    <!-- Editor tools start at the editor column's left edge, not above the file tree. -->
    <div class="ide-tools" role="group" aria-label="Editor tools">
      {#if language === 'jai' && files}
        <button
          type="button"
          class="ide-icon ide-tool"
          data-code-format
          hidden={!enabled}
          disabled
          aria-label="Format file"
          aria-keyshortcuts="Shift+Alt+F"
          title="Format file ({formatShortcut})"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"
            ><path
              d="M3 4.5h14M8.5 8.5H17M8.5 12H17M3 15.5h14M3.5 7.75 6 10.25l-2.5 2.5"
            ></path></svg
          >
        </button>
      {/if}
      <button
        type="button"
        class="ide-icon ide-tool ide-tool--vim"
        data-code-vim
        aria-pressed="false"
        aria-label="Vim mode"
        title="Vim mode"
      >
        <!-- Monochrome Vim mark: a diamond with the slab V cut out (even-odd). -->
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            fill-rule="evenodd"
            d="M10 1.2 18.8 10 10 18.8 1.2 10ZM6.2 6.4h3.2v1.2h-.6l1.8 4.6 1.6-4.6h-.5V6.4h2.1v1.2h-.5l-2.7 7h-1L7 7.6h-.8Z"
          ></path>
        </svg>
      </button>
      {#if language === 'jai' && files}
        <button
          type="button"
          class="ide-icon ide-tool"
          data-code-show-render
          aria-label="Show the Render tab"
          title="Render"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"
            ><path d="M3 4.5h14v11H3zM6.5 12.5l2.5-3 2 2 1.5-1.5 2 2.5"
            ></path></svg
          >
        </button>
      {/if}
      {#if !files}
        <button
          type="button"
          class="ide-icon ide-tool"
          data-code-reset
          aria-label="Reset to starter code"
          title="Reset to starter code"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"
            ><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5"
            ></path></svg
          >
        </button>
      {/if}
      <button
        type="button"
        class="ide-icon ide-tool ide-tool--layout"
        data-code-reset-layout
        aria-label="Reset layout"
        title="Reset layout"
      >
        <!-- Panels back to the default layout: a window with a side bar and a bottom panel. -->
        <svg viewBox="0 0 20 20" aria-hidden="true"
          ><path d="M3 3.5h14v13H3zM7.5 3.5v13M7.5 12h9.5"></path></svg
        >
      </button>
    </div>
    <span class="ide-status" data-code-status role="status" aria-live="polite"
      >{status}</span
    >
    <button
      type="button"
      class="ide-text-button"
      data-code-retry
      hidden={!retryVisible}
      onclick={() => handlers.retry?.()}>Retry</button
    >
    <button
      type="button"
      class="ide-run"
      data-code-run
      disabled={run.disabled}
      hidden={run.running}
      aria-label="Run program"
      title="Run"
      onclick={() => handlers.run?.()}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"
        ><path d="M6 3.5 16 10 6 16.5Z"></path></svg
      >
      <span>Run</span>
      <kbd data-code-shortcut>{shortcut}</kbd>
    </button>
    <button
      type="button"
      class="ide-run ide-run--stop"
      data-code-cancel
      hidden={!run.running}
      aria-label="Stop program"
      title="Stop"
      onclick={() => handlers.cancel?.()}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"
        ><path d="M5 5h10v10H5z"></path></svg
      >
      <span>Stop</span>
    </button>
    <button
      type="button"
      class="ide-icon ide-icon--fullscreen"
      data-code-fullscreen
      aria-label="Enter full screen"
      title="Full screen"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"></path></svg
      >
    </button>
    {#if mode === 'modal' || mode === 'embed'}
      <a
        class="ide-icon ide-icon--page"
        href={page}
        data-code-open-page
        data-astro-reload
        aria-label="Open the {label} playground as a full page"
        title="Open in playground"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"
          ><path d="M14 4h6v6M20 4l-8.5 8.5M18 14v6H4V6h6"></path></svg
        >
      </a>
    {/if}
    {#if mode === 'modal'}
      <button
        type="button"
        class="ide-icon ide-icon--close"
        data-code-close
        aria-label="Close editor"
        title="Close"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"
          ><path d="m6 6 12 12M18 6 6 18"></path></svg
        >
      </button>
    {:else if mode === 'page'}
      <a
        class="ide-icon ide-icon--back"
        href="/projects#{language}"
        data-code-back
        aria-label="Back to projects"
        title="Back to projects"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"
          ><path d="M19 12H5M11 6l-6 6 6 6"></path></svg
        >
      </a>
    {/if}
  </header>

  <div class="ide-body">
    <!-- Default layout; code-workspace-layout.ts re-renders it from the saved one. -->
    <div class="ide-layout" data-code-layout>
      {#if files}
        <div class="ide-dock" data-dock="left" style="flex-basis: 240px">
          <aside class="ide-files" data-code-files-pane aria-label="Files">
            <div class="ide-files-main">
              <div class="ide-pane-head" data-panel-handle>
                <span>Files</span>
                <span class="ide-pane-actions">
                  <button
                    type="button"
                    class="ide-icon ide-icon--small"
                    data-tree-new-file
                    aria-label="New file"
                    title="New file"
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true"
                      ><path
                        d="M5.5 2.5h6l3.5 3.5v11.5h-9.5zM10.25 9v5.5M7.5 11.75H13"
                      ></path></svg
                    >
                  </button>
                  <button
                    type="button"
                    class="ide-icon ide-icon--small"
                    data-tree-new-folder
                    aria-label="New folder"
                    title="New folder"
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true"
                      ><path
                        d="M2.5 5.5h5.25l1.75 1.75h8v9.25h-15zM10 9.25v5M7.5 11.75h5"
                      ></path></svg
                    >
                  </button>
                  <button
                    type="button"
                    class="ide-icon ide-icon--small"
                    data-code-import
                    aria-label="Import folder"
                    title="Import folder (replaces all files)"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"
                      ><path
                        d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1M2 13h10M9 16l3-3-3-3"
                      ></path></svg
                    >
                  </button>
                  <button
                    type="button"
                    class="ide-icon ide-icon--small"
                    data-code-reset
                    aria-label="Reset workspace"
                    title="Reset workspace to the default"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"
                      ><path
                        d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5"
                      ></path></svg
                    >
                  </button>
                </span>
              </div>
              <nav
                class="ide-tree"
                data-code-files
                aria-label="File tree"
              ></nav>
            </div>
            <!-- Filled from the release's examples.json by jai/workspace-ui.ts. -->
            <section
              class="ide-examples"
              data-code-examples-pane
              aria-label="Examples"
              hidden
            >
              <div class="ide-pane-head ide-pane-head--static">
                <span>Examples</span>
              </div>
              <ul class="ide-examples-list" data-code-examples></ul>
            </section>
          </aside>
        </div>
        <div class="ide-divider ide-divider--col" aria-hidden="true"></div>
      {/if}
      <div class="ide-center">
        <div class="ide-editors" data-code-editors>
          {#if files}
            <section
              class="ide-group"
              data-code-group
              data-active
              aria-label="Editor"
            >
              <div class="ide-group-head">
                <div
                  class="ide-filetabs"
                  role="tablist"
                  aria-label="Open files"
                  data-code-tabs
                ></div>
                <div class="ide-group-actions" data-code-group-actions></div>
              </div>
              <div class="ide-editor" data-code-editor></div>
              <div class="ide-empty" data-code-empty hidden>
                <p class="ide-empty-title">No open files</p>
                <p>Open a file from the file tree.</p>
              </div>
            </section>
          {:else}
            <div class="ide-editor" data-code-editor></div>
          {/if}
        </div>
        <div class="ide-divider ide-divider--row" aria-hidden="true"></div>
        <div class="ide-dock" data-dock="bottom" style="flex-basis: 176px">
          <section class="ide-output" data-code-output-pane aria-label="Output">
            <div class="ide-output__head" data-panel-handle>
              <span class="ide-output__title">Output</span>
              <span class="ide-output__summary" data-code-summary></span>
              <button
                type="button"
                class="ide-output__button"
                data-code-clear
                aria-label="Clear output"
                title="Clear output"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true"
                  ><path d="M4.5 6h11M8 6V4h4v2M6 6l.75 10h6.5L14 6"
                  ></path></svg
                >
              </button>
              <button
                type="button"
                class="ide-output__button ide-output__toggle"
                data-code-output-toggle
                aria-expanded="true"
                aria-label="Collapse output"
                title="Collapse output"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true"
                  ><path d="m6 8 4 4 4-4"></path></svg
                >
              </button>
            </div>
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <pre
              data-code-output
              data-empty="Run the program to see its output."
              aria-label="Program output"
              aria-live="polite"
              tabindex="0"></pre>
            <!-- The Jai playground shows an xterm.js terminal here instead of the pre (src/lib/jai/terminal.ts). -->
            <div
              class="ide-terminal"
              data-code-terminal
              role="group"
              aria-label="Program terminal"
              hidden
            ></div>
          </section>
        </div>
      </div>
    </div>
    <!--
      The Render tab's contents. workspace-ui.ts moves it into the editor
      group whose active tab is Render, and back here (hidden) otherwise.
    -->
    {#if language === 'jai' && files}
      <section
        class="ide-render"
        data-code-render-view
        aria-label="Render"
        hidden
      >
        <div class="ide-render__stage" data-code-render data-state="idle">
          <div class="ide-render__message" data-code-render-message>
            <p class="ide-empty-title" data-code-render-title>
              Nothing is rendering
            </p>
            <p data-code-render-detail>
              A program that draws with WebGPU shows here.
            </p>
          </div>
        </div>
      </section>
    {/if}
    <ProjectDemoLoading seed={language} />
  </div>

  <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
  <nav
    class="ide-tabs"
    role="tablist"
    aria-label="Workspace panels"
    onkeydown={onPaneTabKeydown}
  >
    {#if files}
      <button
        type="button"
        data-pane-tab="files"
        role="tab"
        tabindex={pane === 'files' ? 0 : -1}
        aria-selected={pane === 'files'}
        onclick={() => chrome.setPane('files')}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"
          ><path d="M2.5 5.5h5.25l1.75 1.75h8v9.25h-15z"></path></svg
        >
        Files
      </button>
    {/if}
    <button
      type="button"
      data-pane-tab="code"
      role="tab"
      tabindex={pane === 'code' ? 0 : -1}
      aria-selected={pane === 'code'}
      onclick={() => chrome.setPane('code')}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"
        ><path d="m7 6-4 4 4 4M13 6l4 4-4 4"></path></svg
      >
      Code
    </button>
    <button
      type="button"
      data-pane-tab="output"
      role="tab"
      tabindex={pane === 'output' ? 0 : -1}
      aria-selected={pane === 'output'}
      onclick={() => chrome.setPane('output')}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"
        ><path d="M3 4.5h14v11H3zM6 8l2.5 2L6 12M10.5 12.5h3.5"></path></svg
      >
      Output
      <span class="ide-tab-dot" aria-hidden="true"></span>
    </button>
  </nav>
</section>

<style>
  .ide-output {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--ide-panel);
  }

  .ide-output__head {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    height: var(--ide-head);
    flex: none;
    padding: 0 0.4rem 0 1rem;
    /* The header is the panel's drag handle, like the file tree's. */
    cursor: grab;
    user-select: none;
  }

  .ide-output__title {
    color: var(--ide-muted);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  .ide-output__summary {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--ide-faint);
    font: 0.72rem/1 var(--ide-mono);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ide-output__button {
    display: grid;
    cursor: pointer;
    width: 1.65rem;
    height: 1.65rem;
    place-items: center;
    border-radius: var(--ide-r-sm) !important;
    color: var(--ide-muted) !important;
  }

  .ide-output__button:hover {
    color: var(--ide-fg-strong) !important;
    background: var(--ide-hover) !important;
  }

  .ide-output__button svg {
    width: 1rem;
    height: 1rem;
    transition: transform 120ms ease;
  }

  :global(.ide[data-output-collapsed='true']) .ide-output__toggle svg {
    transform: rotate(180deg);
  }

  :global(.ide[data-output-collapsed='true']) :is(pre, .ide-terminal) {
    display: none;
  }

  .ide-terminal {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    overscroll-behavior: contain;
    background: var(--ide-panel);
  }

  .ide-terminal[hidden] {
    display: none;
  }

  /*
   * xterm paints its own background and scrolls its own viewport. The inset
   * is padding on `.xterm`, not the host: the fit addon subtracts the
   * terminal element's padding but measures the host's full box, so padding
   * there made it fit one row too many and cut off the last line.
   */
  .ide-terminal :global(.xterm) {
    box-sizing: border-box;
    height: 100%;
    padding: 0.25rem 0 0.25rem 1rem;
  }

  .ide-terminal :global(.xterm-viewport) {
    background-color: var(--ide-panel) !important;
    overscroll-behavior: contain;
  }

  .ide-terminal :global(.xterm-viewport::-webkit-scrollbar) {
    width: 0.6rem;
  }

  .ide-terminal :global(.xterm-viewport::-webkit-scrollbar-thumb) {
    border: 0.15rem solid transparent;
    border-radius: var(--radius-pill);
    background: var(--ide-rule);
    background-clip: padding-box;
  }

  pre {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0.25rem 1rem 1rem;
    overflow: auto;
    overscroll-behavior: contain;
    color: var(--ide-fg);
    font: 0.8rem/1.65 var(--ide-mono);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  pre {
    transition: opacity 140ms ease;
  }

  pre:global([data-state='stale']) {
    opacity: 0.4;
  }

  pre:global(.is-fresh) {
    animation: ide-output-in 180ms ease-out;
  }

  @keyframes ide-output-in {
    from {
      opacity: 0.4;
    }
    to {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    pre,
    pre:global(.is-fresh) {
      transition: none;
      animation: none;
    }
  }

  pre:focus-visible {
    outline: 2px solid var(--ide-link);
    outline-offset: -2px;
  }

  pre:empty::before {
    content: attr(data-empty);
    color: var(--ide-faint);
    font-family: var(--ide-sans);
  }

  pre:global([aria-busy='true']):empty::before {
    content: 'Running…';
  }

  pre:global([data-kind='error']),
  pre :global([data-stream='stderr']) {
    color: var(--ide-error);
  }

  /* Output with ANSI colour codes keeps the default colour where it sets none. */
  pre :global([data-ansi]) {
    color: var(--ide-fg);
  }

  pre :global(.ansi-bold) {
    font-weight: 700;
  }

  pre :global(.ansi-dim) {
    opacity: 0.7;
  }

  pre :global(.ansi-italic) {
    font-style: italic;
  }

  pre :global(.ansi-underline) {
    text-decoration: underline;
  }

  pre :global(:is(.ansi-fg-red, .ansi-fg-bright-red)) {
    color: var(--ide-error);
  }

  pre :global(:is(.ansi-fg-yellow, .ansi-fg-bright-yellow)) {
    color: var(--ide-warn);
  }

  pre :global(:is(.ansi-fg-green, .ansi-fg-bright-green)) {
    color: var(--ide-ok);
  }

  pre :global(:is(.ansi-fg-blue, .ansi-fg-bright-blue)) {
    color: var(--ide-link);
  }

  pre :global(:is(.ansi-fg-cyan, .ansi-fg-bright-cyan)) {
    color: var(--ide-syntax-type);
  }

  pre :global(:is(.ansi-fg-magenta, .ansi-fg-bright-magenta)) {
    color: var(--ide-syntax-keyword);
  }

  pre :global(:is(.ansi-fg-black, .ansi-fg-bright-black)) {
    color: var(--ide-faint);
  }

  pre :global(:is(.ansi-fg-white, .ansi-fg-bright-white)) {
    color: var(--ide-fg);
  }

  pre :global(.ide-output__exit) {
    color: var(--ide-muted);
  }

  /*
   * The Jacket docs' palette (jacket.matteopolak.com, site.css in matteopolak/jacket).
   * Each token is `light-dark(light, dark)`: the workspace follows the system
   * colour scheme, and `<html data-ide-theme="light|dark">` pins one. Text tokens clear 4.5:1 on their
   * surfaces in both schemes.
   */
  .ide {
    --ide-bg: light-dark(#fdfdfd, #1e1e22);
    --ide-sunken: light-dark(#f7f7f8, #19191c);
    --ide-raised: light-dark(#ffffff, #242428);
    --ide-hover: light-dark(#efeff2, #26262b);
    --ide-rule: light-dark(#e6e6ea, #2c2c31);
    --ide-hair: light-dark(#f0f0f2, #242428);
    /* The frame the panels float on, and the panels themselves. */
    --ide-frame: light-dark(#eeeef1, #141417);
    --ide-panel: var(--ide-bg);
    /* The selected file, example and tab: a soft pill, not a colour. */
    --ide-pill: light-dark(#e9e9ee, #2d2d33);
    --ide-pill-strong: light-dark(#dcdce3, #2d2d33);
    --ide-fg: light-dark(#2f2f35, #d4d4d8);
    --ide-fg-strong: light-dark(#18181b, #f0f0f2);
    --ide-fg2: light-dark(#56565e, #b0b0b8);
    --ide-muted: light-dark(#5f5f69, #9c9ca5);
    --ide-faint: light-dark(#64646e, #9898a2);
    --ide-overlay: light-dark(rgb(24 24 27 / 0.045), rgb(255 255 255 / 0.05));
    --ide-shadow: light-dark(rgb(24 24 27 / 0.1), rgb(0 0 0 / 0.45));
    --ide-scroll: light-dark(#dcdce0, #38383e);
    --ide-scroll-hover: light-dark(#b8b8bf, #4c4c54);
    /* The docs' link blue: selection, focus, the active tab and file. */
    --ide-accent: light-dark(#4a63c8, #8e99e6);
    --ide-link: light-dark(#4a63c8, #a1abf0);
    --ide-on-accent: light-dark(#ffffff, #1b1b1f);
    --ide-selected: light-dark(#eceffa, #262a40);
    --ide-ok: light-dark(#2f7d4d, #6dc98f);
    --ide-ok-bg: light-dark(#f4f9f6, #1a2620);
    --ide-warn: light-dark(#94600c, #d9b26a);
    --ide-error: light-dark(#b3463d, #e5877f);
    --ide-error-bg: light-dark(#fcf5f4, #2b2020);
    --ide-active-line: light-dark(
      rgb(74 99 200 / 0.045),
      rgb(255 255 255 / 0.035)
    );
    --ide-selection: color-mix(in srgb, var(--ide-accent) 22%, transparent);
    --ide-selection-match: var(--ide-overlay);
    --ide-search: color-mix(in srgb, var(--ide-warn) 20%, transparent);
    --ide-search-outline: color-mix(in srgb, var(--ide-warn) 55%, transparent);
    /* Syntax: the docs' keyword, type and string colours, plus a few of the
       same weight for what the docs never highlight. */
    --ide-syntax-keyword: light-dark(#70589f, #ae9ddb);
    --ide-syntax-type: light-dark(#36766f, #7fbfb3);
    --ide-syntax-function: light-dark(#3d55b0, #a9b4f2);
    --ide-syntax-string: light-dark(#8d6032, #cfae86);
    /* Format specifiers (`%`, `%1`) in print-family strings: away from the strings' brown. */
    --ide-syntax-format: light-dark(#a33d6b, #e08fb3);
    --ide-syntax-format-percent: light-dark(#a8507a, #c98aa6);
    --ide-syntax-number: light-dark(#9a4f2c, #e09a7a);
    --ide-syntax-directive: light-dark(#a33d6b, #e08fb3);
    --ide-syntax-comment: light-dark(#5f5f69, #9c9ca5);
    --ide-syntax-punct: light-dark(#56565e, #b0b0b8);
    --ide-sans:
      Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue',
      sans-serif;
    /* Panel spacing and corner radii. */
    --ide-gap: 3px;
    --ide-r: 12px;
    --ide-r-sm: 8px;
    --ide-head: 2.5rem;
    --ide-mono:
      'JetBrains Mono', ui-monospace, 'SF Mono', SFMono-Regular, Menlo,
      Consolas, 'Liberation Mono', monospace;

    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    width: 100%;
    height: 100%;
    overflow: hidden;
    color: var(--ide-fg);
    background: var(--ide-frame);
    border: 1px solid var(--ide-rule);
    border-radius: var(--radius-lg);
    box-shadow: 0 12px 32px var(--ide-shadow);
    color-scheme: light dark;
    font-family: var(--ide-sans);
    font-size: 14px;
  }

  :global(:root[data-ide-theme='light']) .ide {
    color-scheme: light;
  }

  :global(:root[data-ide-theme='dark']) .ide {
    color-scheme: dark;
  }

  /* Thin scrollbars in the theme's colours, as in the docs. */
  .ide,
  .ide :global(*) {
    scrollbar-width: thin;
    scrollbar-color: var(--ide-scroll) transparent;
  }

  /* Full-screen and the full-page playground fill the viewport: no frame corners. */
  .ide:fullscreen,
  .ide--page {
    border-radius: 0;
  }

  .ide:fullscreen {
    border: 0;
  }

  .ide button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    border: 0;
    background: transparent;
  }

  .ide a.ide-icon {
    text-decoration: none;
  }

  .ide button:focus-visible,
  .ide a:focus-visible,
  .ide [tabindex]:focus-visible {
    outline: 2px solid var(--ide-link);
    outline-offset: -2px;
  }

  .ide [hidden] {
    display: none !important;
  }

  .ide :global(svg) {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* Header */
  .ide-bar {
    /*
     * Where the editor column starts: right of the file tree and its divider
     * (multi-file), else the left edge. Capped so a very wide tree never pushes
     * Run and the window buttons out of the bar.
     */
    --ide-editor-start: 0px;

    position: relative;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    height: 3rem;
    padding: 0 calc(var(--ide-gap) + 0.25rem) 0
      calc(var(--ide-editor-start) + 0.25rem);
  }

  /* `--ide-editor-offset` is measured by code-workspace-layout.ts; the fallback is the default tree width. */
  .ide[data-left-dock] .ide-bar {
    --ide-editor-start: min(
      var(--ide-editor-offset, calc(15rem + 3 * var(--ide-gap))),
      calc(100% - 19rem)
    );
  }

  /* `margin-right: auto` keeps Run and the window buttons right-aligned when the status is hidden. */
  .ide-tools {
    display: flex;
    align-items: center;
    gap: 0.125rem;
    flex: none;
    margin-right: auto;
  }

  .ide-tool:disabled {
    opacity: 0.4;
    cursor: default !important;
  }

  .ide-tool:disabled:hover {
    color: var(--ide-muted) !important;
    background: transparent !important;
  }

  .ide-tool:global([aria-busy='true']) svg {
    animation: ide-tool-busy 0.9s ease-in-out infinite alternate;
  }

  @keyframes ide-tool-busy {
    to {
      opacity: 0.35;
    }
  }

  /* The Vim mark is filled; the diamond's V is cut out with even-odd. */
  .ide-tool--vim svg {
    fill: currentColor;
    stroke: none;
  }

  .ide-tool--vim:global([aria-pressed='true']) {
    color: var(--ide-link) !important;
    background: var(--ide-selected) !important;
  }

  .ide-status {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--ide-muted);
    font-size: 0.78rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ide-build {
    flex: none;
    color: var(--ide-muted);
    font-family: var(--ide-mono);
    font-size: 0.72rem;
    white-space: nowrap;
    text-decoration: none;
  }

  /* Above the file tree, which leaves the bar empty left of the editor tools. */
  .ide[data-left-dock] .ide-build {
    position: absolute;
    top: 50%;
    left: calc(var(--ide-gap) + 0.75rem);
    max-width: calc(var(--ide-editor-start) - 2rem);
    overflow: hidden;
    text-overflow: ellipsis;
    transform: translateY(-50%);
  }

  .ide-build:hover,
  .ide-build:focus-visible {
    color: inherit;
    text-decoration: underline;
  }

  .ide-text-button {
    height: 2rem;
    padding: 0 0.75rem;
    font-size: 0.8rem !important;
    font-weight: 600 !important;
    border-radius: var(--ide-r-sm) !important;
    background: var(--ide-pill) !important;
  }

  .ide-text-button:hover {
    background: var(--ide-hover) !important;
  }

  /* The primary action: a solid accent button. */
  .ide-run {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    height: 2rem;
    padding: 0 0.7rem 0 0.6rem;
    margin-left: 0.25rem;
    border-radius: var(--ide-r-sm) !important;
    color: var(--ide-on-accent) !important;
    background: var(--ide-accent) !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    transition:
      background-color 120ms ease,
      box-shadow 120ms ease;
  }

  .ide-run svg {
    width: 0.95rem;
    height: 0.95rem;
    fill: currentColor;
    stroke: none;
  }

  .ide-run:hover:not(:disabled) {
    background: color-mix(
      in srgb,
      var(--ide-accent) 88%,
      var(--ide-fg-strong)
    ) !important;
  }

  .ide-run:disabled {
    opacity: 0.55;
    cursor: not-allowed !important;
  }

  .ide-run kbd {
    padding: 0 0.35rem;
    border-radius: 5px;
    color: inherit;
    background: color-mix(in srgb, var(--ide-fg-strong) 22%, transparent);
    font: 500 11px/1.5 var(--ide-mono);
  }

  .ide-run--stop {
    color: var(--ide-error) !important;
    background: var(--ide-error-bg) !important;
  }

  .ide-run--stop:hover:not(:disabled) {
    background: var(--ide-error-bg) !important;
    box-shadow: inset 0 0 0 1px
      color-mix(in srgb, var(--ide-error) 45%, transparent);
  }

  .ide-icon {
    display: grid;
    width: 2rem;
    height: 2rem;
    place-items: center;
    flex: none;
    border-radius: var(--ide-r-sm) !important;
    color: var(--ide-muted) !important;
    transition:
      color 120ms ease,
      background 120ms ease;
  }

  .ide-icon svg {
    width: 1.1rem;
    height: 1.1rem;
  }

  .ide-icon:hover {
    color: var(--ide-fg-strong) !important;
    background: var(--ide-hover) !important;
  }

  .ide-icon--close:hover {
    color: var(--ide-error) !important;
    background: var(--ide-error-bg) !important;
  }

  .ide-icon--fullscreen {
    margin-left: 0.25rem;
  }

  .ide-icon--small {
    width: 1.65rem;
    height: 1.65rem;
  }

  .ide-icon--small svg {
    width: 1rem;
    height: 1rem;
  }

  /* Body */
  .ide-body {
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    min-height: 0;
    padding: 0 var(--ide-gap) var(--ide-gap);
  }

  .ide-files {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  /* Files and Examples are two cards; code-workspace-layout.ts puts a row
     divider (the gap) between them. */
  .ide-files-main,
  .ide-examples {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    background: var(--ide-panel);
    border-radius: var(--ide-r);
  }

  .ide-files-main {
    min-height: 5rem;
  }

  .ide-pane-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    height: var(--ide-head);
    flex: none;
    padding: 0 0.4rem 0 1rem;
    color: var(--ide-muted);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    cursor: grab;
    user-select: none;
  }

  .ide-pane-actions {
    display: flex;
  }

  .ide-tree {
    flex: 1 1 0;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0 0.375rem 1rem;
  }

  /* The lower half of the Files pane: the release's preset workspaces. */
  .ide-examples {
    min-height: 4.5rem;
  }

  .ide-examples[hidden] {
    display: none;
  }

  .ide-pane-head--static {
    cursor: auto;
  }

  .ide-examples-list {
    flex: 1 1 0;
    min-height: 0;
    margin: 0;
    padding: 0 0.375rem 1rem;
    overflow: auto;
    overscroll-behavior: contain;
    list-style: none;
  }

  .ide-examples-list :global(.example-item) {
    position: relative;
    display: grid;
    gap: 0.2rem;
    width: 100%;
    padding: 0.5rem 0.75rem 0.5rem 0.625rem;
    border: 0;
    border-radius: var(--ide-r-sm) !important;
    background: none;
    color: var(--ide-fg2) !important;
    text-align: left;
    cursor: pointer;
  }

  .ide-examples-list :global(.example-item:hover) {
    background: var(--ide-overlay) !important;
  }

  .ide-examples-list :global(.example-item[aria-current]) {
    background: var(--ide-pill) !important;
  }

  .ide-examples-list :global(.example-item[aria-current] .example-title) {
    color: var(--ide-fg-strong);
  }

  .ide-examples-list :global(.example-title) {
    overflow: hidden;
    font: 500 13px/1.3 var(--ide-sans);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ide-examples-list :global(.example-summary) {
    overflow: hidden;
    color: var(--ide-muted);
    font-size: 12px;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ide-tree :global(.tree-row) {
    position: relative;
    display: flex;
    align-items: center;
  }

  /*
   * Every row's icon starts at the same column for its depth, files and folders
   * alike; a folder's chevron sits in the gutter to the left of its icon. One
   * level of nesting moves the icon a full step right of its parent's.
   */
  .ide-tree {
    --tree-gutter: 1.375rem;
    --tree-indent: 1.15rem;
  }

  .ide-tree :global(.tree-item) {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    width: 100%;
    min-width: 0;
    height: 1.875rem;
    padding: 0 2rem 0
      calc(var(--tree-gutter) + var(--depth, 0) * var(--tree-indent));
    border-radius: var(--ide-r-sm) !important;
    color: var(--ide-fg2) !important;
    font: 13px/1 var(--ide-mono) !important;
    text-align: left;
    white-space: nowrap;
  }

  .ide-tree :global(.tree-item:hover),
  .ide-tree :global(.tree-row:hover .tree-item) {
    color: var(--ide-fg) !important;
    background: var(--ide-overlay) !important;
  }

  /* The open file: plain text on a soft pill. */
  .ide-tree :global(.tree-item[aria-current]) {
    color: var(--ide-fg-strong) !important;
    background: var(--ide-pill) !important;
  }

  .ide-tree :global(.tree-icon) {
    width: 1rem;
    height: 1rem;
    color: var(--ide-muted);
  }

  .ide-tree :global(.folder .tree-icon) {
    color: color-mix(in srgb, var(--ide-warn) 70%, var(--ide-muted));
  }

  /* File-type tints, shared by tree rows and tabs (icons from jai/file-icons.ts). */
  /* Jai files take the Jacket logo's coral. */
  .ide :global(svg[data-icon='jai']) {
    color: light-dark(#c95a45, #ff8e78);
  }

  .ide :global(svg[data-icon='config']) {
    color: var(--ide-link);
  }

  .ide :global(svg[data-icon='markdown']) {
    color: color-mix(in srgb, var(--ide-link) 45%, var(--ide-fg));
  }

  .ide :global(svg[data-icon='text']),
  .ide :global(svg[data-icon='file']) {
    color: var(--ide-muted);
  }

  .ide-tree :global(.tree-chevron) {
    width: 0.85rem;
    height: 0.85rem;
    margin-left: -1rem;
    margin-right: 0.15rem;
    color: var(--ide-faint);
    transition: transform 120ms ease;
  }

  .ide-tree :global(.tree-item[aria-expanded='true'] .tree-chevron) {
    transform: rotate(90deg);
  }

  .ide-tree :global(.tree-label) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ide-tree :global(.children) {
    position: relative;
  }

  .ide-tree
    :global(
      .children[data-tree-children]:not([data-tree-children=''])::before
    ) {
    position: absolute;
    top: 0;
    bottom: 0;
    /* Under the parent folder's chevron. */
    left: calc(
      var(--tree-gutter) - 0.575rem + (var(--depth, 1) - 1) * var(--tree-indent)
    );
    width: 1px;
    content: '';
    background: var(--ide-rule);
  }

  .ide-tree :global(.tree-more) {
    position: absolute;
    right: 0.25rem;
    display: grid;
    width: 1.5rem;
    height: 1.5rem;
    place-items: center;
    border-radius: 6px !important;
    color: var(--ide-muted) !important;
    opacity: 0;
  }

  .ide-tree :global(.tree-row:hover .tree-more),
  .ide-tree :global(.tree-row:focus-within .tree-more),
  .ide-tree :global(.tree-more[aria-expanded='true']) {
    opacity: 1;
  }

  .ide-tree :global(.tree-more:hover) {
    color: var(--ide-fg-strong) !important;
    background: var(--ide-hover) !important;
  }

  .ide-tree :global(.tree-more-icon) {
    width: 1rem;
    height: 1rem;
    stroke-width: 2.6;
  }

  .ide-tree :global(.tree-name-input) {
    display: block;
    width: calc(
      100% - var(--tree-gutter) - var(--depth, 0) * var(--tree-indent) - 0.5rem
    );
    height: 1.75rem;
    margin: 0.05rem 0.5rem 0.05rem
      calc(var(--tree-gutter) + var(--depth, 0) * var(--tree-indent));
    padding: 0 0.45rem;
    color: var(--ide-fg-strong);
    background: var(--ide-bg);
    border: 1px solid var(--ide-accent);
    border-radius: 6px;
    outline: none;
    font: 0.875rem/1 var(--ide-mono);
  }

  .ide-tree :global(.tree-name-input::placeholder) {
    color: var(--ide-faint);
  }

  .ide :global(.tree-menu) {
    position: absolute;
    z-index: 20;
    min-width: 11rem;
    padding: 0.3rem;
    background: var(--ide-raised);
    border: 1px solid var(--ide-hair);
    border-radius: var(--ide-r);
    box-shadow: 0 0.75rem 2rem var(--ide-shadow);
  }

  .ide :global(.tree-menu button) {
    display: block;
    width: 100%;
    padding: 0.45rem 0.7rem;
    /* Menu radius minus its 0.3rem padding, so items nest inside the frame. */
    border-radius: 7px !important;
    color: var(--ide-fg);
    font-size: 0.8rem;
    text-align: left;
  }

  .ide :global(.tree-menu button:hover),
  .ide :global(.tree-menu button:focus) {
    color: var(--ide-fg-strong);
    background: var(--ide-hover);
    outline: none;
  }

  .ide :global(.tree-menu button[data-danger]) {
    color: var(--ide-error);
  }

  /* An editor group: its tab strip (with the group's actions) over the editor. */
  .ide-group {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--ide-bg);
  }

  .ide-group-head {
    display: flex;
    flex: none;
    height: var(--ide-head);
    min-width: 0;
    padding: 0.3125rem 0.3125rem 0;
  }

  .ide-editor {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .ide-editors > .ide-editor {
    flex: 1 1 0;
  }

  /* Open-file tabs (jai): pills in a strip as tall as the file tree's pane head. */
  .ide-filetabs {
    display: flex;
    flex: 1 1 auto;
    gap: 0.125rem;
    height: 100%;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .ide-filetabs::-webkit-scrollbar {
    display: none;
  }

  .ide-filetabs :global(.ide-filetab) {
    position: relative;
    display: flex;
    align-items: center;
    flex: none;
    max-width: 16rem;
    height: calc(var(--ide-head) - 0.625rem);
    color: var(--ide-muted);
    border-radius: var(--ide-r-sm);
  }

  .ide-filetabs :global(.ide-filetab:hover) {
    color: var(--ide-fg);
    background: var(--ide-overlay);
  }

  .ide-filetabs :global(.ide-filetab[data-active]) {
    color: var(--ide-fg-strong);
    background: var(--ide-pill);
  }

  /* With several groups, the unfocused group's open tab is quieter. */
  :global(.ide-split)
    .ide-group:not([data-active])
    .ide-filetabs
    :global(.ide-filetab[data-active]) {
    color: var(--ide-fg);
    background: var(--ide-overlay);
  }

  .ide-filetabs :global(.ide-filetab[data-dragging]) {
    opacity: 0.5;
  }

  .ide-filetabs :global(.ide-filetab-open) {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    height: 100%;
    padding: 0 0.1rem 0 0.7rem;
    font: 0.78rem/1 var(--ide-mono) !important;
    white-space: nowrap;
  }

  .ide-filetabs :global(.ide-filetab-name) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ide-filetabs :global(.ide-filetab[data-preview] .ide-filetab-name) {
    font-style: italic;
  }

  .ide-filetabs :global(.ide-filetab-folder) {
    color: var(--ide-faint);
    font-size: 0.7rem;
  }

  .ide-filetabs :global(.ide-filetab-icon) {
    width: 1rem;
    height: 1rem;
    margin-left: -0.15rem;
  }

  /* Inactive tabs dim their icon with the label. */
  .ide-filetabs :global(.ide-filetab:not([data-active]) .ide-filetab-icon) {
    opacity: 0.75;
  }

  .ide-filetabs :global(.ide-filetab-readonly) {
    width: 0.75rem;
    height: 0.75rem;
    color: var(--ide-faint);
  }

  .ide-filetabs :global(.ide-filetab-close) {
    display: grid;
    width: 1.35rem;
    height: 1.35rem;
    margin: 0 0.3rem 0 0.2rem;
    place-items: center;
    border-radius: 6px !important;
    color: var(--ide-muted) !important;
    opacity: 0;
  }

  .ide-filetabs :global(.ide-filetab-close svg) {
    width: 0.85rem;
    height: 0.85rem;
    stroke-width: 1.8;
  }

  .ide-filetabs :global(.ide-filetab[data-active] .ide-filetab-close),
  .ide-filetabs :global(.ide-filetab:hover .ide-filetab-close),
  .ide-filetabs :global(.ide-filetab:focus-within .ide-filetab-close) {
    opacity: 1;
  }

  .ide-filetabs :global(.ide-filetab-close:hover) {
    color: var(--ide-fg-strong) !important;
    background: var(--ide-hover) !important;
  }

  .ide-empty {
    flex: 1 1 0;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 0.35rem;
    min-height: 0;
    padding: 1.5rem;
    color: var(--ide-muted);
    background: var(--ide-bg);
    font-size: 0.82rem;
    text-align: center;
  }

  .ide-empty p {
    margin: 0;
  }

  .ide-empty-title {
    color: var(--ide-fg);
    font-weight: 700;
  }

  /* The Render tab: a WebGPU program's canvas, or why nothing is drawn. */
  .ide-render {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--ide-bg);
  }

  .ide-render[hidden] {
    display: none;
  }

  .ide-render__stage {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--ide-bg);
  }

  .ide-render__stage:global([data-state='drawing']) {
    background: #000;
  }

  .ide-render__message {
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 0.35rem;
    padding: 1.5rem;
    color: var(--ide-muted);
    font-size: 0.82rem;
    text-align: center;
  }

  .ide-render__message p {
    max-width: 22rem;
    margin: 0;
  }

  .ide-render__message :global(code) {
    color: var(--ide-fg);
    font: 0.78rem var(--ide-mono);
  }

  .ide-render__stage:global([data-state='drawing']) .ide-render__message {
    display: none;
  }

  .ide-render__stage:global([data-state='unsupported']) .ide-empty-title {
    color: var(--ide-warn);
  }

  .ide-render__stage :global(canvas) {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    outline: none;
  }

  .ide-render__stage:not([data-state='drawing']) :global(canvas) {
    visibility: hidden;
  }

  /* Keys go to the program while the canvas has focus: say so with a ring over it. */
  .ide-render__stage::after {
    position: absolute;
    inset: 0;
    content: '';
    pointer-events: none;
  }

  .ide-render__stage:global([data-state='drawing']):has(
      :global(canvas:focus)
    )::after {
    box-shadow: inset 0 0 0 1px var(--ide-accent);
  }

  /* The shared loader covers the body only, so close and retry stay usable. */
  .ide-body :global(.project-demo-loading) {
    z-index: 10;
    color: var(--ide-fg);
    background: var(--ide-bg);
  }

  .ide-body :global(.project-demo-loading p) {
    color: var(--ide-muted);
  }

  .ide-body :global(.project-demo-loading p code) {
    color: var(--ide-fg);
    border-color: var(--ide-rule);
    background: var(--ide-raised);
  }

  /* Narrow-screen tabs */
  .ide-tabs {
    display: none;
  }

  @media (max-width: 42rem) {
    .ide {
      /* iOS zooms the page when focusing text below 16px. */
      --ide-code-size: 16px;

      grid-template-rows: auto minmax(0, 1fr) auto;
      border: 0;
      /* A full-screen sheet on phones (the blog embed's frame still clips it). */
      border-radius: 0;
      box-shadow: none;
    }

    /* The tree is its own pane here, so the tools start at the left edge. */
    .ide-bar,
    .ide[data-left-dock] .ide-bar {
      --ide-editor-start: 0px;

      height: calc(3.25rem + env(safe-area-inset-top));
      padding: env(safe-area-inset-top) 0.35rem 0 0.35rem;
    }

    .ide-run {
      height: 2.5rem;
      padding: 0 0.9rem 0 0.75rem;
    }

    /* Nothing docks or splits on phones, so there is no layout to reset. */
    .ide-run kbd,
    .ide-icon--fullscreen,
    .ide-tool--layout {
      display: none !important;
    }

    .ide-icon {
      width: 2.5rem;
      height: 2.5rem;
    }

    .ide-icon--small {
      width: 2.5rem;
      height: 2.5rem;
    }

    .ide-status,
    .ide-build {
      display: none;
    }

    .ide-pane-head {
      cursor: auto;
    }

    .ide {
      --ide-head: 3rem;
      --ide-tab-clear: 0.25rem;
    }

    .ide-filetabs :global(.ide-filetab-open) {
      font-size: 0.85rem !important;
    }

    /* Touch has no hover: every tab shows its close button. */
    .ide-filetabs :global(.ide-filetab-close) {
      width: 2rem;
      height: 2rem;
      margin-right: 0.15rem;
      opacity: 1;
    }

    .ide :global(.ide-output__toggle) {
      display: none !important;
    }

    .ide :global(.ide-output pre:not([hidden])) {
      display: block !important;
    }

    .ide-tree :global(.tree-name-input),
    .ide :global(.cm-rename-input),
    .ide :global(.cm-panel input) {
      font-size: 16px !important;
    }

    .ide-tree :global(.tree-item) {
      height: 2.5rem;
      font-size: 0.875rem !important;
    }

    .ide-tree :global(.tree-more) {
      width: 2.25rem;
      height: 2.25rem;
      opacity: 1;
    }

    /* The dividers are hidden here, so the gap separates the two cards. */
    .ide-files {
      gap: var(--ide-gap);
    }

    /* The pill fills the button, so the nav padding is its clearance above
       and below (the bottom one sits over the safe-area inset). */
    .ide-tabs {
      display: flex;
      padding: var(--ide-tab-clear) var(--ide-gap)
        calc(var(--ide-tab-clear) + env(safe-area-inset-bottom));
    }

    .ide-tabs button {
      position: relative;
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.2rem;
      height: 3.25rem;
      color: var(--ide-muted);
      font-size: 0.7rem;
      font-weight: 600;
      isolation: isolate;
    }

    .ide-tabs button svg {
      width: 1.25rem;
      height: 1.25rem;
    }

    .ide-tabs button[aria-selected='true'] {
      color: var(--ide-fg-strong);
    }

    /* The selected tab's icon and label sit on a pill, like the selected file. */
    .ide-tabs button[aria-selected='true']::before {
      position: absolute;
      inset: 0 calc(50% - 2.25rem);
      z-index: -1;
      content: '';
      border-radius: var(--radius-pill);
      background: var(--ide-pill-strong);
    }

    .ide-tab-dot {
      position: absolute;
      top: 0.5rem;
      left: calc(50% + 0.55rem);
      display: none;
      width: 0.45rem;
      height: 0.45rem;
      border-radius: 50%;
      background: var(--ide-accent);
    }

    .ide[data-output-unread='true'] .ide-tab-dot {
      display: block;
    }
  }

  :global {
    /*
   * Dock, split and drag chrome. code-workspace-layout.ts and workspace-ui.ts
   * build these elements in script, so they carry no scoped-style attribute;
   * every rule is anchored at `.ide` instead.
   */
    .ide .ide-layout {
      display: flex;
      grid-area: 1 / 1;
      min-width: 0;
      min-height: 0;
    }

    .ide .ide-center {
      display: flex;
      flex: 1 1 0;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
    }

    .ide .ide-editors {
      display: flex;
      flex: 1 1 0;
      min-width: 0;
      min-height: 0;
    }

    /* A dock holds one or two panels: stacked at the sides, side by side above or below. */
    .ide .ide-dock {
      display: flex;
      flex: none;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .ide .ide-dock[data-dock='left'],
    .ide .ide-dock[data-dock='right'] {
      flex-direction: column;
    }

    /* Each panel is a rounded card on the frame. */
    .ide .ide-group,
    .ide .ide-output,
    .ide .ide-editors > .ide-editor {
      overflow: hidden;
      border-radius: var(--ide-r);
    }

    .ide .ide-dock {
      gap: var(--ide-gap);
    }

    .ide .ide-divider:has(+ .ide-examples[hidden]) {
      display: none;
    }

    /* Rows, tabs and pills built in script miss the scoped button rules. */
    .ide
      :is(
        .tree-item,
        .tree-more,
        .example-item,
        .ide-filetab-open,
        .ide-filetab-close,
        .tree-menu button,
        .ide-tabs button
      ) {
      cursor: pointer;
    }

    .ide .ide-dock > .ide-files,
    .ide .ide-dock > .ide-output {
      flex: 1 1 0;
      min-width: 0;
      min-height: 0;
    }

    /* The drawing size, at the right of the Render tab's group head. */
    .ide .ide-render-size {
      align-self: center;
      padding: 0 0.6rem;
      color: var(--ide-faint);
      font: 400 0.72rem/1 var(--ide-mono);
      white-space: nowrap;
    }

    .ide .ide-render-size:empty {
      display: none;
    }

    .ide .ide-split {
      display: flex;
      min-width: 0;
      min-height: 0;
    }

    .ide .ide-split[data-direction='column'] {
      flex-direction: column;
    }

    .ide .ide-split > * {
      min-width: 0;
      min-height: 0;
    }

    .ide .ide-divider {
      position: relative;
      z-index: 6;
      flex: none;
      background: transparent no-repeat center;
      touch-action: none;
      transition: background-size 120ms ease;
    }

    .ide .ide-divider::after {
      position: absolute;
      content: '';
    }

    /* Dividers are the gaps between cards; hovering one shows a thin line. */
    .ide .ide-divider--col {
      width: var(--ide-gap);
      cursor: col-resize;
      background-size: 2px 0;
    }

    /* The gap is thin, so the grab area reaches over the card edges. */
    .ide .ide-divider--col::after {
      inset: 0 -3px;
    }

    .ide .ide-divider--row {
      height: var(--ide-gap);
      cursor: row-resize;
      background-size: 0 2px;
    }

    .ide .ide-divider--row::after {
      inset: -3px 0;
    }

    .ide .ide-divider[role='separator']:hover,
    .ide .ide-divider:focus-visible,
    .ide .ide-divider.active {
      background-image: linear-gradient(var(--ide-accent), var(--ide-accent));
      outline: none;
    }

    .ide .ide-divider--col[role='separator']:hover,
    .ide .ide-divider--col:focus-visible,
    .ide .ide-divider--col.active {
      background-size: 2px calc(100% - 2 * var(--ide-r));
    }

    .ide .ide-divider--row[role='separator']:hover,
    .ide .ide-divider--row:focus-visible,
    .ide .ide-divider--row.active {
      background-size: calc(100% - 2 * var(--ide-r)) 2px;
    }

    /* A collapsed output keeps its rule but cannot be resized. */
    .ide[data-output-collapsed='true']
      .ide-divider:has(+ .ide-dock > .ide-output),
    .ide[data-output-collapsed='true']
      .ide-dock:has(> .ide-output)
      + .ide-divider {
      pointer-events: none;
    }

    .ide.resizing,
    .ide.dragging {
      user-select: none;
    }

    .ide.dragging,
    .ide.dragging * {
      cursor: grabbing !important;
    }

    /* Drag and drop: the region a drop would take, and the dragged item's name. */
    .ide .ide-drop {
      position: absolute;
      z-index: 40;
      pointer-events: none;
      border-radius: var(--radius-sm);
      background: color-mix(in oklch, var(--ide-accent) 20%, transparent);
      box-shadow: inset 0 0 0 1px
        color-mix(in oklch, var(--ide-accent) 65%, transparent);
      transition:
        left 80ms ease,
        top 80ms ease,
        width 80ms ease,
        height 80ms ease;
    }

    .ide .ide-drop[hidden] {
      display: none;
    }

    .ide .ide-drop[data-insert] {
      background: var(--ide-accent);
      box-shadow: none;
      transition: none;
    }

    .ide .ide-drag-label {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 41;
      max-width: 16rem;
      overflow: hidden;
      padding: 0.3rem 0.6rem;
      color: var(--ide-fg-strong);
      background: var(--ide-raised);
      border: 1px solid var(--ide-rule);
      border-radius: var(--radius-sm);
      box-shadow: 0 0.5rem 1.5rem var(--ide-shadow);
      font: 0.78rem/1.2 var(--ide-mono);
      text-overflow: ellipsis;
      white-space: nowrap;
      pointer-events: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .ide .ide-drop {
        transition: none;
      }
    }

    /*
   * Phones: one pane at a time. The dock and split containers step aside
   * (`display: contents`), so the tree, the focused editor group and the
   * output share the body's single grid cell and `data-pane` picks one.
   */
    @media (max-width: 42rem) {
      .ide .ide-layout,
      .ide .ide-center,
      .ide .ide-dock,
      .ide .ide-editors,
      .ide .ide-split {
        display: contents;
      }

      .ide .ide-divider {
        display: none;
      }

      .ide .ide-files,
      .ide .ide-group,
      .ide .ide-output,
      .ide .ide-editors > .ide-editor {
        grid-area: 1 / 1;
      }

      .ide .ide-files,
      .ide .ide-group:not([data-active]),
      .ide[data-pane='files'] .ide-group,
      .ide[data-pane='output'] .ide-group,
      .ide[data-pane='files'] .ide-editors > .ide-editor,
      .ide[data-pane='output'] .ide-editors > .ide-editor,
      .ide[data-pane='code'] .ide-output,
      .ide[data-pane='files'] .ide-output {
        display: none;
      }

      .ide[data-pane='files'] .ide-files {
        display: flex;
      }
    }
  }

  /*
   * The confirmation dialog (workspace-actions.ts) is created in the panel at
   * runtime, so it inherits the tokens and colour scheme; it looks like the
   * docs' menus: a surface card with a hairline border and a soft shadow.
   */
  :global(.ide-confirm) {
    /* The global reset zeroes the UA's `margin: auto`, so centre it explicitly. */
    position: fixed;
    inset: 50% auto auto 50%;
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 1rem;
    width: min(27rem, calc(100vw - 2rem));
    padding: 1.25rem 1.35rem 1.1rem;
    color: var(--ide-fg);
    background: var(--ide-raised);
    border: 1px solid var(--ide-rule);
    border-radius: 12px;
    box-shadow: 0 12px 32px var(--ide-shadow);
    font-family: var(--ide-sans);
    transform: translate(-50%, -50%);
  }

  :global(.ide-confirm[open]) {
    animation: ide-confirm-enter 200ms cubic-bezier(0.2, 0.75, 0.25, 1) both;
  }

  :global(.ide-confirm[open][data-closing='true']) {
    animation: ide-confirm-exit 150ms ease-in both;
  }

  :global(.ide-confirm)::backdrop {
    background: rgb(24 24 27 / 0.3);
    backdrop-filter: blur(2px);
    animation: ide-confirm-fade-in 200ms ease-out both;
  }

  :global(.ide-confirm[data-closing='true'])::backdrop {
    animation: ide-confirm-fade-out 150ms ease-in both;
  }

  :global(.ide-confirm__icon) {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 8px;
    color: var(--ide-error);
    background: var(--ide-error-bg);
  }

  :global(.ide-confirm__body) {
    min-width: 0;
  }

  :global(.ide-confirm h2) {
    margin: 0.3rem 0 0.4rem;
    color: var(--ide-fg-strong);
    font-size: 16px;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.3;
  }

  :global(.ide-confirm p) {
    margin: 0;
    color: var(--ide-fg2);
    font-size: 14px;
    line-height: 1.6;
  }

  :global(.ide-confirm__actions) {
    grid-column: 1 / -1;
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1.1rem;
    padding-top: 0.9rem;
    border-top: 1px solid var(--ide-hair);
  }

  /* The docs' `.btn`. */
  :global(.ide-confirm button) {
    padding: 4px 12px;
    font: 500 13px/1.5 var(--ide-sans);
    color: var(--ide-fg2);
    background: var(--ide-raised);
    border: 1px solid var(--ide-rule);
    border-radius: 6px;
    cursor: pointer;
    transition:
      background-color 120ms ease,
      border-color 120ms ease;
  }

  :global(.ide-confirm button:hover) {
    color: var(--ide-fg);
    border-color: color-mix(in srgb, var(--ide-rule), var(--ide-fg) 20%);
  }

  :global(.ide-confirm .ide-confirm__danger) {
    color: var(--ide-error);
    background: var(--ide-error-bg);
    border-color: transparent;
    font-weight: 600;
  }

  :global(.ide-confirm .ide-confirm__danger:hover) {
    color: var(--ide-error);
    border-color: color-mix(in srgb, var(--ide-error) 45%, transparent);
  }

  :global(.ide-confirm button:focus-visible) {
    outline: 2px solid var(--ide-link);
    outline-offset: 2px;
  }

  @keyframes -global-ide-confirm-enter {
    from {
      opacity: 0;
      transform: translate(-50%, -47%) scale(0.97);
    }
    to {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
  }

  @keyframes -global-ide-confirm-exit {
    from {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
    to {
      opacity: 0;
      transform: translate(-50%, -48%) scale(0.98);
    }
  }

  @keyframes -global-ide-confirm-fade-in {
    from {
      opacity: 0;
    }
  }

  @keyframes -global-ide-confirm-fade-out {
    to {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    :global(.ide-confirm),
    :global(.ide-confirm)::backdrop {
      animation: none !important;
    }
  }
</style>
