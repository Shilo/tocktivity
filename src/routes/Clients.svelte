<script lang="ts">
  /*
    Who you work for, their projects, and the rates time is billed at. The list is the object: a client's rate
    changes where it stands, projects are added under their client, and the rest of a client opens beside.
    A project without a rate uses its client's. Archived records stay out of the way until asked for.
  */
  import { tick } from 'svelte';
  import { t } from 'whisper-i18n/svelte';
  import ClientPanel, { patchClient, perHour, rateChanged, rateHint } from '../components/ClientPanel.svelte';
  import ProjectPanel from '../components/ProjectPanel.svelte';
  import InlineEdit from '../components/InlineEdit.svelte';
  import Menu from '../components/Menu.svelte';
  import Icon from '../components/Icon.svelte';
  import { compareNames } from '$lib/i18n';
  import { app, describe, formatLocale, newId, nextColor, refresh, repo } from '$lib/state/app.svelte';
  import { announce, toast } from '$lib/ui/toasts.svelte';
  import { currencyDigits } from '$lib/domain/money';
  import { amountText, parseMoneyInput } from '$lib/domain/money-text';
  import type { Client, Id, Minor, Project } from '$lib/domain/types';

  let editingClient = $state<Id | null>(null);
  let editingProject = $state<Id | null>(null);
  let showArchived = $state(false);

  const digits = $derived(currencyDigits(app.settings?.currency ?? 'USD'));

  const byName = (a: { name: string }, b: { name: string }) => compareNames(a.name, b.name);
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

  function visibleProjects(c: Client): Project[] {
    const list = projectsOf.get(c.id) ?? [];
    return c.archived || showArchived ? list : list.filter((p) => !p.archived);
  }

  // ------------------------------------------------------------ the rate on a client's row

  const rateEdits: Record<Id, ReturnType<typeof InlineEdit> | undefined> = {};
  /** A client just added here: its first rate is part of making it, not a change worth a notice. */
  let fresh: Id | null = null;

  async function saveRate(c: Client, text: string): Promise<string | null> {
    let rate: Minor | null = null;
    if (text) {
      rate = parseMoneyInput(text, digits);
      if (rate === null) return rateHint(digits);
    }
    if (rate === c.rate) return null;
    const res = await patchClient(c, { rate });
    if (!res.ok) return describe(res.error);
    if (fresh === c.id) announce(rate === null ? t('client.rateNone', { name: c.name }) : t('client.rateNow', { name: c.name, rate: perHour(rate) }));
    else rateChanged(res.value, c.rate);
    fresh = null;
    return null;
  }

  // ------------------------------------------------------------ adding a client: a name, Enter, then its rate

  let addingClient = $state(false);
  let clientDraft = $state('');
  let clientProblem = $state('');
  let clientInput = $state<HTMLInputElement>();
  let addClientButton = $state<HTMLButtonElement>();
  let saving = false;

  async function openClientAdder(): Promise<void> {
    if (!addingClient) clientProblem = '';
    addingClient = true;
    await tick();
    clientInput?.focus();
  }
  function closeClientAdder(refocus: boolean): void {
    addingClient = false;
    clientDraft = clientProblem = '';
    if (refocus) addClientButton?.focus();
  }
  /** Enter goes on to the new client's rate; leaving the field only adds the client. */
  async function addClient(thenRate: boolean): Promise<void> {
    const name = clientDraft.trim();
    if (saving) return;
    if (!name) return closeClientAdder(true);
    saving = true;
    try {
      const res = await repo().saveClient({ id: newId(), name, color: nextColor() }, null);
      if (!res.ok) {
        clientProblem = describe(res.error);
        return;
      }
      await refresh();
      closeClientAdder(false);
      announce(t('common.added', { name: res.value.name }));
      if (!thenRate) return;
      fresh = res.value.id;
      await tick();
      void rateEdits[res.value.id]?.edit();
    } finally {
      saving = false;
      void addWaiting();
    }
  }

  // ------------------------------------------------------------ adding a project under its client

  let addingFor = $state<Id | null>(null);
  let projectDraft = $state('');
  let projectProblem = $state('');
  let projectInput = $state<HTMLInputElement>();

  async function openProjectAdder(clientId: Id): Promise<void> {
    projectDraft = projectProblem = '';
    addingFor = clientId;
    await tick();
    projectInput?.focus();
  }
  async function closeProjectAdder(refocus: boolean): Promise<void> {
    const was = addingFor;
    addingFor = null;
    projectDraft = projectProblem = '';
    if (!refocus || !was) return;
    await tick();
    document.querySelector<HTMLElement>(`[data-add-for="${CSS.escape(was)}"]`)?.focus();
  }
  /**
   * Enter keeps the field open for the next project; leaving it adds what was typed and closes it.
   * A name confirmed while the one before it is still being saved waits its turn. Nothing that was confirmed
   * is dropped, even if the field is closed before its turn comes.
   */
  const waiting: { clientId: Id; name: string }[] = [];
  /** The project being saved right now, so a second Enter or leaving the field does not add it again. */
  let inFlight: { clientId: Id; name: string } | null = null;
  async function addProject(clientId: Id, keepOpen: boolean): Promise<void> {
    const name = projectDraft.trim();
    if (saving) {
      const again = inFlight?.clientId === clientId && inFlight.name === name;
      if (name && !again) {
        waiting.push({ clientId, name });
        projectDraft = '';
      }
      if (!keepOpen && addingFor === clientId) void closeProjectAdder(false);
      return;
    }
    if (!name) return closeProjectAdder(keepOpen);
    saving = true;
    inFlight = { clientId, name };
    try {
      const res = await repo().saveProject({ id: newId(), clientId, name }, null);
      if (!res.ok) {
        if (addingFor === clientId) projectProblem = describe(res.error);
        else toast(describe(res.error));
        return;
      }
      await refresh();
      announce(t('common.added', { name: res.value.name }));
      if (addingFor !== clientId) return;
      if (keepOpen) {
        // Keep whatever was typed for the next project while this one was being saved.
        if (projectDraft.trim() === name) projectDraft = '';
        projectProblem = '';
      } else void closeProjectAdder(false);
    } finally {
      saving = false;
      inFlight = null;
      void addWaiting();
    }
  }
  async function addWaiting(): Promise<void> {
    if (saving) return;
    const next = waiting.shift();
    if (!next) return;
    saving = true;
    try {
      const res = await repo().saveProject({ id: newId(), clientId: next.clientId, name: next.name }, null);
      if (!res.ok) {
        // Its field has moved on, so the reason is said where it will be seen, with the name it is about.
        toast(t('place.problem', { place: next.name, problem: describe(res.error) }));
        return;
      }
      await refresh();
      announce(t('common.added', { name: res.value.name }));
    } finally {
      saving = false;
      void addWaiting();
    }
  }
</script>

<div class="page">
  <h1 class="vh">{t('nav.clients')}</h1>

  <div class="toolrow">
    <button bind:this={addClientButton} type="button" class="btn" aria-label={t('clients.add')} onclick={openClientAdder}><Icon name="plus" size={16} />{t('clients.addButton')}</button>
    <span class="grow"></span>
    {#if archivedCount}
      <Menu label={t('common.more')}>
        <button type="button" role="menuitemcheckbox" class="menu-item" aria-checked={showArchived} onclick={() => (showArchived = !showArchived)}>
          {t('clients.showArchived')} <span class="count">{archivedCount}</span>
        </button>
      </Menu>
    {/if}
  </div>

  {#if addingClient || active.length}
    <ul class="ledger first">
      {#if addingClient}
        <li class="client">
          <div class="crow">
            <span class="float" data-c={nextColor()}></span>
            <input
              bind:this={clientInput}
              bind:value={clientDraft}
              class="adder big"
              type="text"
              maxlength="120"
              autocomplete="off"
              aria-label={t('clients.namePlaceholder')}
              placeholder={t('clients.namePlaceholder')}
              aria-invalid={clientProblem ? 'true' : undefined}
              onkeydown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addClient(true);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeClientAdder(true);
                }
              }}
              onblur={() => {
                // An empty field stays: closing it would move the list under the pointer that is leaving it.
                if (clientDraft.trim()) void addClient(false);
              }}
            />
          </div>
          {#if clientProblem}<p class="error-text" role="alert">{clientProblem}</p>{/if}
        </li>
      {/if}
      {#each active as c (c.id)}{@render row(c)}{/each}
    </ul>
  {:else if app.clients.length}
    <p class="none">{t('clients.allArchived')}</p>
  {:else}
    <p class="none">{t('clients.none')}</p>
  {/if}

  {#if showArchived && archived.length}
    <section class="archived" aria-labelledby="archived-h">
      <h2 id="archived-h">{t('clients.archivedList')}</h2>
      <ul class="ledger">
        {#each archived as c (c.id)}{@render row(c)}{/each}
      </ul>
    </section>
  {/if}
</div>

{#snippet row(c: Client)}
  {@const projects = visibleProjects(c)}
  <li class="client" class:is-archived={c.archived}>
    <div class="crow">
      <button type="button" class="cname" onclick={() => (editingClient = c.id)} aria-label={t(c.archived ? 'clients.editArchived' : 'clients.edit', { name: c.name })}>
        <span class="float" data-c={c.color}></span>
        <span class="name">{c.name}</span>
      </button>
      <span class="rate">
        <InlineEdit
          bind:this={rateEdits[c.id]}
          value={c.rate === null ? '' : amountText(c.rate, digits, formatLocale())}
          label={t('clients.rateFor', { name: c.name })}
          empty={t('clients.setRate')}
          align="end"
          inputmode="decimal"
          maxlength={16}
          size={8}
          placeholder={amountText(0, digits, formatLocale())}
          onsave={(text) => saveRate(c, text)}
        >
          <span class="num">{c.rate === null ? '' : perHour(c.rate)}</span>
        </InlineEdit>
      </span>
    </div>
    {#if projects.length || !c.archived}
      <ul class="projects" aria-label={t('clients.projects', { name: c.name })}>
        {#each projects as p (p.id)}
          <li>
            <button
              type="button"
              class="rowlink prow"
              onclick={() => (editingProject = p.id)}
              aria-label={t(p.archived ? 'clients.editProjectArchived' : 'clients.editProject', { name: p.name, rate: p.rate === null ? t('clients.clientRate') : perHour(p.rate) })}
            >
              <span class="name">{p.name}</span>
              {#if p.archived && !c.archived}<span class="tag">{t('common.archived')}</span>{/if}
              {#if p.rate !== null}<span class="prate num">{perHour(p.rate)}</span>{/if}
            </button>
          </li>
        {/each}
        {#if !c.archived}
          <li class="padd">
            {#if addingFor === c.id}
              <input
                bind:this={projectInput}
                bind:value={projectDraft}
                class="adder"
                type="text"
                maxlength="120"
                autocomplete="off"
                aria-label={t('clients.newProjectFor', { name: c.name })}
                placeholder={t('clients.projectName')}
                aria-invalid={projectProblem ? 'true' : undefined}
                onkeydown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void addProject(c.id, true);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    void closeProjectAdder(true);
                  }
                }}
                onblur={() => void addProject(c.id, false)}
              />
              {#if projectProblem}<p class="error-text" role="alert">{projectProblem}</p>{/if}
            {:else}
              <button type="button" class="btn quiet add" data-add-for={c.id} aria-label={t('clients.addProjectTo', { name: c.name })} onclick={() => openProjectAdder(c.id)}>
                <Icon name="plus" size={14} />{t('clients.addProjectButton')}
              </button>
            {/if}
          </li>
        {/if}
      </ul>
    {/if}
  </li>
{/snippet}

<ClientPanel target={editingClient} onclose={() => (editingClient = null)} />
<ProjectPanel target={editingProject} onclose={() => (editingProject = null)} />

<style>
  /* The tool row's rule already closes the top of the list. */
  .first {
    border-top: 0;
  }
  .client {
    padding-block: var(--s2);
  }
  /* A client's line: the name opens it, the rate on the right edge changes where it stands. */
  .crow {
    display: flex;
    align-items: center;
    gap: var(--s3);
    min-height: var(--hit);
  }
  .cname {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-height: var(--hit);
    margin-left: calc(-1 * var(--s2));
    padding-inline: var(--s2);
    border: 0;
    border-radius: var(--r-sm);
    background: none;
    color: inherit;
    font-size: var(--t-lg);
    font-weight: 600;
    text-align: left;
    transition: background-color var(--dur) var(--ease);
  }
  .cname:hover {
    background: var(--sunk);
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The figure's text ends on the row's right edge; the button's padding hangs past it. */
  .rate {
    flex: none;
    margin-right: -0.375rem;
    font-weight: 500;
  }
  .rate :global(.ie),
  .rate :global(.ie-edit) {
    margin-inline: 0;
  }
  .rate :global(.ie) {
    min-height: var(--hit);
  }
  .projects {
    list-style: none;
    margin: 0;
    padding: 0 0 0 1.125rem;
  }
  .prow {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-height: var(--hit);
    padding-block: var(--s1);
  }
  .prow .name {
    color: var(--ink-2);
  }
  .prow:hover .name {
    color: var(--ink);
  }
  .prate {
    margin-left: auto;
    flex: none;
    color: var(--ink-2);
    font-size: var(--t-sm);
  }
  .tag {
    flex: none;
    color: var(--ink-3);
    font-size: var(--t-xs);
  }
  .padd {
    padding-block: 0.125rem;
  }
  .add {
    margin-left: -0.875rem;
    color: var(--ink-3);
    font-size: var(--t-sm);
  }
  .add:hover {
    color: var(--ink);
  }
  /* A name being typed: a field only for as long as it is being written. */
  .adder {
    width: min(100%, 24rem);
    min-height: var(--hit);
    margin-left: calc(-1 * var(--s2));
    padding: 0 calc(var(--s2) - 1px);
    border: 1px solid var(--accent);
    border-radius: var(--r-sm);
    background: var(--surface);
    font: inherit;
  }
  .adder.big {
    margin-left: 0;
    font-size: var(--t-lg);
    font-weight: 600;
  }
  .adder::placeholder {
    color: var(--ink-3);
    opacity: 1;
    font-weight: 400;
  }
  .adder:focus-visible {
    outline-offset: 0;
  }
  .adder[aria-invalid='true'] {
    border-color: var(--alarm);
  }
  .client .error-text {
    margin-top: var(--s1);
  }
  .is-archived .cname {
    color: var(--ink-2);
  }
  .none {
    padding-block: var(--s4);
    color: var(--ink-2);
  }
  .count {
    margin-left: auto;
    padding-left: var(--s3);
    color: var(--ink-3);
  }
  .archived {
    margin-top: var(--s6);
  }
  .archived h2 {
    margin-bottom: var(--s2);
    color: var(--ink-2);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  @media (pointer: coarse) {
    .adder {
      font-size: 1rem;
    }
    .adder.big {
      font-size: 1.0625rem;
    }
  }
</style>
