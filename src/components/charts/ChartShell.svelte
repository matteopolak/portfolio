<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ChartTable } from '../../lib/charts/table';

  let {
    id,
    title,
    caption,
    table,
    unit,
    children,
    legend,
  }: {
    id: string;
    title?: string;
    caption?: string;
    table: ChartTable;
    /** The y axis unit, shown above the plot so tick labels read as e.g. "4 million tokens". */
    unit?: string;
    children: Snippet;
    legend?: Snippet;
  } = $props();
</script>

<figure
  class="chart"
  aria-labelledby={title ? `${id}-title` : undefined}
  data-chart-id={id}
>
  <div class="chart__head">
    {#if title}<p class="chart__title" id="{id}-title">{title}</p>{/if}
    <!-- Revealed by lib/charts/data-dialog.ts; without JS the hidden table below still serves screen readers. -->
    <button
      type="button"
      class="button button--plain chart__data-button"
      data-chart-data
      aria-haspopup="dialog"
      hidden
    >
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        ><rect x="1.5" y="2.5" width="13" height="11" /><path
          d="M1.5 6.5h13M1.5 10h13M6 6.5v7"
        /></svg
      >
      Data
    </button>
  </div>
  {#if unit}<p class="chart__unit" aria-hidden="true">{unit}</p>{/if}
  {@render children()}
  {@render legend?.()}
  {#if caption}<figcaption class="chart__caption">{caption}</figcaption>{/if}
  <div class="chart__data visually-hidden" data-chart-table>
    <table>
      {#if title}<caption>{title}</caption>{/if}
      <thead>
        <tr>
          {#each table.columns as column}<th scope="col">{column}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each table.rows as row}
          <tr>
            {#each row as cell, index}
              {#if index === 0}<th scope="row">{cell}</th>{:else}<td>{cell}</td
                >{/if}
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</figure>

<style>
  .chart {
    container-type: inline-size;
    margin: 2rem 0;
    padding: 1rem 0;
    border-block: 1px solid var(--soft-rule);
    color: var(--ink);
  }

  .chart__title {
    margin: 0 0 0.75rem;
    font: 20px / 26px var(--font-text);
    font-synthesis: none;
  }

  .chart__caption {
    margin: 0.75rem 0 0;
    color: var(--muted);
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .chart__unit {
    margin: 0 0 0.25rem;
    color: var(--muted);
    font-size: 0.75rem;
    line-height: 1.2;
  }

  .chart__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin: 0 0 0.75rem;
  }

  .chart__head .chart__title {
    margin: 0;
  }

  .chart__data-button {
    flex: none;
    margin-left: auto;
    padding: 0 10px 2px;
  }

  .chart__data-button[hidden] {
    display: none;
  }
</style>
