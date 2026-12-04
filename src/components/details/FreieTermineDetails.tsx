import type { FreieTermine, Buchungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface FreieTermineDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: FreieTermine;
  /** 1:N „Buchungen" (termin): VOLLE Liste — der Block filtert auf diesen Record. */
  buchungenList: Buchungen[];
  /** Zeilen-Klick → overlay.push auf das Buchungen-Detail (nie der Edit-Dialog). */
  onOpenBuchungen: (record: Buchungen) => void;
  /** Kontextuelles „+": öffnet den Buchungen-Dialog mit diesem Record vorgesetzt. */
  onAddBuchungen?: () => void;
}

export function FreieTermineDetails({
  record,
  buchungenList,
  onOpenBuchungen,
  onAddBuchungen,
}: FreieTermineDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('freie_termine', 'therapeutin')} value={record.fields.therapeutin} format="pill" />
        <RecordField label={fieldLabel('freie_termine', 'termin_beginn')} value={record.fields.termin_beginn} format="datetime" />
        <RecordField label={fieldLabel('freie_termine', 'dauer')} value={record.fields.dauer} format="pill" />
        <RecordField label={fieldLabel('freie_termine', 'behandlungsart')} value={record.fields.behandlungsart} format="pill" />
        <RecordField label={fieldLabel('freie_termine', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('buchungen')}
        items={buchungenList.filter(r => extractRecordId(r.fields.termin) === record.record_id)}
        map={r => ({ name: displayNameOf('buchungen', r.fields as Record<string, unknown>) || appLabel('buchungen'), meta: displayPart(r.fields.geburtsdatum) })}
        onOpen={onOpenBuchungen}
        onAdd={onAddBuchungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.FREIE_TERMINE} recordId={record.record_id} readOnly={!perms.canWrite('freie_termine')} />
    </>
  );
}
