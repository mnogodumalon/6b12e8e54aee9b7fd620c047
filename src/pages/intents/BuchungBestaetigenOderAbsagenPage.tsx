/**
 * Buchung bestätigen oder absagen — 4-Schritt-Wizard.
 * Steps: 1) Angefragte Buchung wählen → 2) Angaben, Beschwerden und Verordnung prüfen
 *        → 3) Bestätigen oder absagen → 4) Prüfen & speichern (Termin wird wieder frei gesetzt).
 * Reads: buchungen (angefragt), freie_termine (der Termin der Buchung).
 * Writes: buchungen (buchungsstatus), freie_termine (status = frei) via useBuchungBestaetigenOderAbsagenFlow.
 * Composes: IntentWizardShell, EntitySelectStep, Field, ChoiceGroup, StepNav, SummaryStep, SuccessStep.
 */
import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconCheck, IconX } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Field } from '@/components/blocks/Field';
import { ChoiceGroup } from '@/components/blocks/ChoiceGroup';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { StatusBadge } from '@/components/blocks/StatusBadge';
import { fieldText, fieldLookup, fieldDate, fieldRef, uploadDisplayName } from '@/lib/journey';
import { useBuchungBestaetigenOderAbsagenFlow } from '@/lib/journey/flows/BuchungBestaetigenOderAbsagen';
import { tx } from '@/i18n';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground break-words">{value || '—'}</dd>
    </div>
  );
}

function formatMoment(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy HH:mm');
  } catch {
    return iso;
  }
}

export default function BuchungBestaetigenOderAbsagenPage() {
  const [step, setStep] = useState(1);
  const flow = useBuchungBestaetigenOderAbsagenFlow({
    steps: { buchungen: 1, freie_termine: 2, buchungsstatus: 3 },
    items: {
      buchungen: (b, ctx) => ({
        id: b.id,
        title: `${fieldText(b, 'vorname')} ${fieldText(b, 'nachname')}`.trim() || tx('Ohne Namen'),
        subtitle: [ctx.ref('termin'), fieldText(b, 'beschwerden')].filter(Boolean).join(' — ') || undefined,
      }),
    },
  });

  const buchungId = flow.targets.buchungen.selectedId;
  const buchung = flow.targets.buchungen.record;
  const terminId = flow.targets.freie_termine.selectedId;
  const terminRecord = flow.targets.freie_termine.record;
  const bookingTerminRef = buchung ? fieldRef(buchung, 'termin') : null;

  // The booking knows its slot: load it, take it into the pick and select it, so the plan can free it again.
  useEffect(() => {
    if (!buchungId || !bookingTerminRef || terminId === bookingTerminRef) return;
    let on = true;
    void flow.port.get('freie_termine', bookingTerminRef).then(rec => {
      if (!on || !rec) return;
      flow.picks.freie_termine.adopt(rec);
      flow.targets.freie_termine.onSelect(rec.id);
    });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per picked booking
  }, [buchungId, bookingTerminRef]);

  const status = flow.forms.buchungen.get('buchungsstatus');
  const decision = typeof status === 'string' ? status : '';
  const decisionLabel = decision === 'bestaetigt' ? tx('Bestätigt') : decision === 'abgesagt' ? tx('Abgesagt') : '';
  const name = buchung ? `${fieldText(buchung, 'vorname')} ${fieldText(buchung, 'nachname')}`.trim() : '';
  const terminText = terminRecord
    ? [formatMoment(fieldDate(terminRecord, 'termin_beginn')), fieldLookup(terminRecord, 'therapeutin')?.label, fieldLookup(terminRecord, 'behandlungsart')?.label].filter(Boolean).join(' · ')
    : '';

  const statusChoice = flow.forms.buchungen.choice('buchungsstatus');
  const decisionOptions = statusChoice.options.filter(o => o.key !== 'angefragt');

  const restart = () => {
    flow.reset();
    setStep(1);
  };

  return (
    <IntentWizardShell
      title={tx('Buchung bestätigen oder absagen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine angefragte Buchung prüfen und bestätigen oder absagen.'),
        needs: [tx('Die Angaben der Patientin oder des Patienten'), tx('Ggf. die ärztliche Verordnung')],
      }}
    >
      <WizardStep label={tx('Anfrage')} description={tx('Welche offene Buchungsanfrage möchtest du bearbeiten?')}>
        <EntitySelectStep
          {...flow.picks.buchungen.select}
          {...flow.pick('buchungen')}
          avatar="initials"
          searchPlaceholder={tx('Name, Telefon oder E-Mail …')}
          emptyText={tx('Aktuell gibt es keine offenen Buchungsanfragen.')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Sieh dir Angaben, Beschwerden und Verordnung in Ruhe an.')}>
        {buchung ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-border bg-card p-4 overflow-hidden">
              <DetailRow label={tx('Name')} value={name} />
              <DetailRow label={tx('Termin')} value={terminText} />
              <DetailRow label={tx('Telefon')} value={fieldText(buchung, 'telefon')} />
              <DetailRow label={tx('E-Mail')} value={fieldText(buchung, 'email')} />
              <DetailRow label={tx('Krankenkasse')} value={fieldLookup(buchung, 'krankenkasse')?.label ?? ''} />
              <DetailRow
                label={tx('Ärztliche Verordnung')}
                value={buchung.fields.hat_verordnung === true ? tx('Ja') : tx('Nein')}
              />
              {buchung.fields.verordnung_datei ? (
                <DetailRow label={tx('Datei zur Verordnung')} value={uploadDisplayName(buchung.fields.verordnung_datei)} />
              ) : null}
            </dl>
            <div className="rounded-xl border border-border bg-muted p-4">
              <p className="text-xs text-muted-foreground">{tx('Beschwerden')}</p>
              <p className="mt-1 text-sm text-foreground whitespace-pre-wrap break-words">
                {fieldText(buchung, 'beschwerden') || '—'}
              </p>
            </div>
            <StepNav onBack={() => setStep(1)} onNext={() => true} nextStepLabel={tx('Entscheiden')} />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Entscheidung')} description={tx('Bestätigen oder absagen? Bei einer Absage wird der Termin wieder frei.')}>
        {buchung ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{name}</span>
              {terminText ? <span>· {terminText}</span> : null}
              <StatusBadge statusKey="angefragt" label={fieldLookup(buchung, 'buchungsstatus')?.label} />
            </div>
            <Field form={flow.forms.buchungen} name="buchungsstatus">
              <ChoiceGroup {...statusChoice} options={decisionOptions} value={decision === 'angefragt' ? null : statusChoice.value} />
            </Field>
            {decision === 'bestaetigt' && (
              <p className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-100 rounded-lg px-3 py-2">
                <IconCheck size={16} className="shrink-0" />
                {tx('Die Buchung wird bestätigt.')}
              </p>
            )}
            {decision === 'abgesagt' && (
              <p className="flex items-center gap-2 text-sm text-red-700 bg-red-100 rounded-lg px-3 py-2">
                <IconX size={16} className="shrink-0" />
                {tx('Die Buchung wird abgesagt und der Termin wieder freigegeben.')}
              </p>
            )}
            <StepNav
              onBack={() => setStep(2)}
              onNext={() => {
                if (decision !== 'bestaetigt' && decision !== 'abgesagt') return tx('Bitte wähle „Bestätigen“ oder „Absagen“.');
                return flow.validateStep(3);
              }}
              nextStepLabel={tx('Prüfen')}
            />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Speichern')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'entscheidung', label: tx('Entscheidung'), value: decisionLabel || '—', step: 3 },
            ]}
            whatHappensNext={tx('Der Buchungsstatus wird gespeichert und der zugehörige Termin wird wieder auf „frei“ gesetzt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Nächste Anfrage prüfen'), onClick: restart },
            { label: tx('Freie Termine anlegen'), href: '#/intents/freie-termine-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Die Entscheidung ist gespeichert. Mit „Entscheidung zurücknehmen“ setzt du die Buchung wieder auf „angefragt“.')}
        />
      )}
    </IntentWizardShell>
  );
}
