/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'freieTermine'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.freieTermine.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.freieTermine.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.freieTermine.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.freieTermine              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   freie_termine: therapeutin, termin_beginn, dauer, behandlungsart, status  ·  ← buchungen (list + contextual +)
 *   buchungen: termin, vorname, nachname, geburtsdatum, telefon, email, hat_verordnung, verordnung_datei, …  ·  → freie_termine
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { FreieTermine, Buchungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichBuchungen } from '@/lib/enrich';
import type { EnrichedBuchungen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { FreieTermineDialog, type FreieTermineDialogDefaults } from '@/components/dialogs/FreieTermineDialog';
import { FreieTermineDetails } from '@/components/details/FreieTermineDetails';
import { BuchungenDialog, type BuchungenDialogDefaults } from '@/components/dialogs/BuchungenDialog';
import { BuchungenDetails } from '@/components/details/BuchungenDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'freieTermine'; record: FreieTermine }
  | { type: 'buchungen'; record: EnrichedBuchungen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  freieTermine: EntityCrudApi<FreieTermine, FreieTermineDialogDefaults>;
  buchungen: EntityCrudApi<Buchungen, BuchungenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { freieTermine: FreieTermine[]; buchungen: EnrichedBuchungen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [freieTermineDialog, setFreieTermineDialog] = useState<{ defaults?: FreieTermineDialogDefaults; editing?: FreieTermine } | null>(null);
  const [buchungenDialog, setBuchungenDialog] = useState<{ defaults?: BuchungenDialogDefaults; editing?: Buchungen } | null>(null);
  const enrichedBuchungen = useMemo(() => enrichBuchungen(data.buchungen, { freieTermineMap: data.freieTermineMap }), [data.buchungen, data.freieTermineMap]);

  function detailFreieTermine(record: FreieTermine, push = false) {
    const item: OverlayItem = { type: 'freieTermine', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitFreieTermine(fields: FreieTermine['fields']) {
    const editing = freieTermineDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setFreieTermine(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateFreieTermineEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('freie_termine')} — ${t('crud_updated')}`, async () => {
        data.setFreieTermine(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateFreieTermineEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('freie_termine', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createFreieTermineEntry(fields);
      undoToast(`${appLabel('freie_termine')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('freie_termine', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailBuchungen(record: Buchungen, push = false) {
    const rec = enrichedBuchungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'buchungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitBuchungen(fields: Buchungen['fields']) {
    const editing = buchungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setBuchungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateBuchungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('buchungen')} — ${t('crud_updated')}`, async () => {
        data.setBuchungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateBuchungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('buchungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createBuchungenEntry(fields);
      undoToast(`${appLabel('buchungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('buchungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <FreieTermineDialog
        open={freieTermineDialog !== null}
        onClose={() => setFreieTermineDialog(null)}
        onSubmit={submitFreieTermine}
        defaultValues={freieTermineDialog?.defaults}
        recordId={freieTermineDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['FreieTermine']}
        enablePhotoLocation={AI_PHOTO_LOCATION['FreieTermine']}
      />
      <BuchungenDialog
        open={buchungenDialog !== null}
        onClose={() => setBuchungenDialog(null)}
        onSubmit={submitBuchungen}
        defaultValues={buchungenDialog?.defaults}
        recordId={buchungenDialog?.editing?.record_id}
        freieTermineList={data.freieTermine}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'freieTermine') {
            return (
              <>
                <RecordHeader title={displayNameOf('freie_termine', top.record.fields as Record<string, unknown>) || appLabel('freie_termine')} subtitle={top.record.fields.termin_beginn ? formatDate(top.record.fields.termin_beginn) : undefined} />
                <FreieTermineDetails
                  record={top.record}
                  buchungenList={data.buchungen}
                  onOpenBuchungen={(r) => detailBuchungen(r, true)}
                  onAddBuchungen={perms.canWrite('buchungen') ? () => setBuchungenDialog({ defaults: { termin: createRecordUrl(APP_IDS.FREIE_TERMINE, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'buchungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('buchungen', top.record.fields as Record<string, unknown>) || appLabel('buchungen')} subtitle={top.record.fields.geburtsdatum ? formatDate(top.record.fields.geburtsdatum) : undefined} />
                <BuchungenDetails
                  record={top.record}
                  freieTermineList={data.freieTermine}
                  onOpenFreieTermine={(r) => detailFreieTermine(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'freieTermine') return perms.canWrite('freie_termine');
          if (top.type === 'buchungen') return perms.canWrite('buchungen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'freieTermine') setFreieTermineDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'buchungen') setBuchungenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    freieTermine: {
      openCreate: (defaults?: FreieTermineDialogDefaults) => (perms.canWrite('freie_termine') ? setFreieTermineDialog({ defaults }) : refuse()),
      openEdit: (record: FreieTermine) => (perms.canWrite('freie_termine') ? setFreieTermineDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: FreieTermine) => detailFreieTermine(record, false),
      canWrite: perms.canWrite('freie_termine'),
    },
    buchungen: {
      openCreate: (defaults?: BuchungenDialogDefaults) => (perms.canWrite('buchungen') ? setBuchungenDialog({ defaults }) : refuse()),
      openEdit: (record: Buchungen) => (perms.canWrite('buchungen') ? setBuchungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Buchungen) => detailBuchungen(record, false),
      canWrite: perms.canWrite('buchungen'),
    },
    enriched: { freieTermine: data.freieTermine, buchungen: enrichedBuchungen },
  };
}
