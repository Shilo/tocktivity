<script lang="ts">
  /*
    Who you work for, their projects, and the rates time is billed at. A project without a rate uses
    its client's. Archived records stay out of the way until asked for.
  */
  import ClientPanel from '../components/ClientPanel.svelte';
  import ProjectPanel from '../components/ProjectPanel.svelte';
  import Icon from '../components/Icon.svelte';
  import { app } from '$lib/state/app.svelte';
  import { currencyDigits, formatMoney } from '$lib/domain/money';
  import type { Client, Id, Minor, Project } from '$lib/domain/types';

  let editingClient = $state<Id | 'new' | null>(null);
  let editingProject = $state<{ id: Id | null; clientId: Id } | null>(null);
  let showArchived = $state(false);

  const currency = $derived(app.settings?.currency ?? 'USD');
  const digits = $derived(currencyDigits(currency));
  const locale = $derived(app.settings?.locale ?? 'en-US');

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  const active = $derived(app.clients.filter((c) => !c.archived).sort(byName));
  const archived = $derived(app.clients.filter((c) => c.archived).sort(byName));
  const projectsOf = $derived.by(() => {
    const map = new Map<Id, Project[]>();
    for (const p of [...app.projects].sort(byName)) {
      const list = map.get(p.clientId);
      if (list) list.push(p);
      else map.set(p.clientId, [p]);
    }
    return map;
  });
  /** Archived clients, plus archived projects of clients that are still active. */
  const archivedCount = $derived(archived.length + app.projects.filter((p) => p.archived && active.some((c) => c.id === p.clientId)).length);

  function rate(minor: Minor): string {
    return `${formatMoney(minor, currency, digits, locale)} / hour`;
  }

  function visibleProjects(c: Client): Project[] {
    const list = projectsOf.get(c.id) ?? [];
    return c.archived || showArchived ? list : list.filter((p) => !p.archived);
  }
</script>

<div class="page">
  <div class="page-head">
    <h1>Clients</h1>
    {#if app.clients.length}
      <button type="button" class="btn" onclick={() => (editingClient = 'new')}><Icon name="plus" size={16} />New client</button>
    {/if}
  </div>

  {#if !app.clients.length}
    <div class="empty">
      <h2>No clients yet</h2>
      <p>
        A client holds a rate, billing details and projects. The quickest way to add one is to type a new name in the start field on
        <a href="#/">Timers</a> and press Enter. You can also add one here and fill in the details first.
      </p>
      <button type="button" class="btn primary" onclick={() => (editingClient = 'new')}><Icon name="plus" size={16} />New client</button>
    </div>
  {:else}
    {#if active.length}
      {@render list(active)}
    {:else}
      <p class="muted">Every client is archived. Show them to restore one, or add a new client.</p>
    {/if}

    {#if archivedCount}
      <p class="toggle">
        <button type="button" class="btn quiet" aria-expanded={showArchived} onclick={() => (showArchived = !showArchived)}>
          <Icon name={showArchived ? 'down' : 'chevron'} size={16} />{showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
        </button>
      </p>
    {/if}

    {#if showArchived && archived.length}
      <section class="archived" aria-labelledby="archived-h">
        <h2 id="archived-h">Archived clients</h2>
        <p class="hint">Archived clients do not appear when you start a timer. Their time and invoices are kept.</p>
        {@render list(archived)}
      </section>
    {/if}
  {/if}
</div>

{#snippet list(clients: Client[])}
  <ul class="ledger">
    {#each clients as c (c.id)}
      {@const projects = visibleProjects(c)}
      <li class="client" class:is-archived={c.archived}>
        <button type="button" class="rowlink line head" onclick={() => (editingClient = c.id)} aria-label="{c.name}, {c.rate === null ? 'no rate set' : rate(c.rate)}{c.archived ? ', archived' : ''}">
          <span class="who">
            <span class="float" data-c={c.color}></span>
            <span class="name">{c.name}</span>
            {#if c.archived}<span class="tag">Archived</span>{/if}
          </span>
          {#if c.contactName || c.email}
            <span class="contact">{[c.contactName, c.email].filter(Boolean).join(' · ')}</span>
          {/if}
          <span class="rate num" class:faint={c.rate === null}>{c.rate === null ? 'No rate set' : rate(c.rate)}</span>
        </button>
        <ul class="projects" aria-label="Projects for {c.name}">
          {#each projects as p (p.id)}
            <li>
              <button type="button" class="rowlink line project" onclick={() => (editingProject = { id: p.id, clientId: c.id })} aria-label="{p.name}, {p.rate === null ? 'client rate' : rate(p.rate)}{p.archived ? ', archived' : ''}">
                <span class="who">
                  <span class="name">{p.name}</span>
                  {#if p.archived && !c.archived}<span class="tag">Archived</span>{/if}
                </span>
                <span class="rate num" class:faint={p.rate === null}>{p.rate === null ? 'Client rate' : rate(p.rate)}</span>
              </button>
            </li>
          {/each}
          {#if !c.archived}
            <li>
              <button type="button" class="btn quiet add" onclick={() => (editingProject = { id: null, clientId: c.id })} aria-label="Add a project to {c.name}">
                <Icon name="plus" size={14} />Add project
              </button>
            </li>
          {/if}
        </ul>
      </li>
    {/each}
  </ul>
{/snippet}

<ClientPanel target={editingClient} onclose={() => (editingClient = null)} />
<ProjectPanel target={editingProject} onclose={() => (editingProject = null)} />

<style>
  .client {
    padding-block: var(--s1) var(--s2);
  }
  .line {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'who rate';
    align-items: baseline;
    column-gap: var(--s4);
  }
  .head {
    grid-template-areas:
      'who rate'
      'contact contact';
  }
  .who {
    grid-area: who;
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .head {
    padding-bottom: var(--s2);
  }
  .head .name {
    font-weight: 600;
    font-size: var(--t-lg);
  }
  .contact {
    grid-area: contact;
    padding-left: 1.125rem;
    color: var(--ink-2);
    font-size: var(--t-sm);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rate {
    grid-area: rate;
    justify-self: end;
    font-size: var(--t-sm);
  }
  .head .rate {
    font-size: var(--t-md);
    font-weight: 500;
  }
  .tag {
    flex: none;
    color: var(--ink-3);
    font-size: var(--t-xs);
    font-weight: 400;
  }
  .projects {
    list-style: none;
    margin: 0;
    padding: 0 0 0 1.125rem;
  }
  .project {
    padding-block: var(--s2);
  }
  .project .name {
    color: var(--ink-2);
  }
  .project:hover .name {
    color: var(--ink);
  }
  .add {
    margin-left: -0.875rem;
    font-size: var(--t-sm);
  }
  .is-archived .name {
    color: var(--ink-2);
  }
  .toggle {
    margin-top: var(--s4);
    margin-left: -0.875rem;
  }
  .archived {
    margin-top: var(--s5);
  }
  .archived h2 {
    font-size: var(--t-md);
  }
  .archived .hint {
    margin: var(--s1) 0 var(--s3);
  }
</style>
