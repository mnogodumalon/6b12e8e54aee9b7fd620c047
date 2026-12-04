/**
 * Freie Termine anlegen — 3-Schritt-Wizard.
 * Steps: 1) Therapeutin wählen → 2) Termine mit Datum, Uhrzeit, Dauer und Behandlungsart erfassen → 3) Prüfen & anlegen.
 * Reads: freie_termine (Überschneidungs-Check). Writes: freie_termine (mehrere Einträge pro Durchlauf, Status "frei" fest).
 * Composes: IntentWizardShell, Bound, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { addMinutes, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { Bound } from '@/components/blocks/Bound';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldLookup } from '@/lib/journey';
import { useFreieTermineAnlegenFlow } from '@/lib/journey/flows/FreieTermineAnlegen';
import type { ListEntry } from '@/lib/journey/flows/FreieTermineAnlegen';
import { tx } from '@/i18n';

interface Slot { therapeutin: string; start: Date; end: Date }

function minutesOf(key: string | undefined): number {
  return key === 'minuten_60' ? 60 : 30;
}

function toSlot(therapeutin: unknown, beginn: unknown, dauer: unknown): Slot | null {
  if (typeof therapeutin !== 'string' || typeof beginn !== 'string' || !beginn) return null;
  const start = parseISO(beginn);
  if (Number.isNaN(start.getTime())) return null;
  return { therapeutin, start, end: addMinutes(start, minutesOf(typeof dauer === 'string' ? dauer : undefined)) };
}

function overlaps(a: Slot, b: Slot): boolean {
  return a.therapeutin === b.therapeutin && a.start < b.end && b.start < a.end;
}

export default function FreieTermineAnlegenPage() {
  const [step, setStep] = useState(1);
  const entriesRef = useRef<ListEntry[]>([]);

  const flow = useFreieTermineAnlegenFlow({
    steps: { therapeutin: 1, termin_beginn: 2, dauer: 2, behandlungsart: 2 },
    check: async ctx => {
      const planned = entriesRef.current
        .map(e => toSlot(e.values.therapeutin, e.values.termin_beginn, e.values.dauer))
        .filter((s): s is Slot => s !== null);
      const message = tx('Diese Therapeutin hat zu dieser Zeit bereits einen Termin.');
      for (let i = 0; i < planned.length; i++) {
        for (let j = i + 1; j < planned.length; j++) {
          if (overlaps(planned[i], planned[j])) return message;
        }
      }
      const existing = await ctx.port.list('freie_termine');
      for (const r of existing) {
        const slot = toSlot(
          fieldLookup(r, 'therapeutin')?.key,
          r.fields.termin_beginn,
          fieldLookup(r, 'dauer')?.key,
        );
        if (slot && planned.some(p => overlaps(p, slot))) return message;
      }
      return null;
    },
  });
  entriesRef.current = flow.lists.freie_termine.entries as unknown as ListEntry[];

  const form = flow.forms.freie_termine;

  return (
    <IntentWizardShell
      title={tx('Freie Termine anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege die freien Termine der Woche je Therapeutin an.'),
        needs: [tx('Therapeutin'), tx('Datum und Uhrzeit der Termine'), tx('Dauer und Behandlungsart')],
      }}
    >
      <WizardStep label={tx('Therapeutin')} description={tx('Für welche Therapeutin legst du Termine an?')}>
        <div className="space-y-4">
          <Bound form={form} name="therapeutin" />
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Termine erfassen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Termine')} description={tx('Erfasse jeden Termin mit Datum, Uhrzeit, Dauer und Behandlungsart.')}>
        <div className="space-y-4">
          <ListEntries list={flow.lists.freie_termine} addLabel={tx('Termin hinzufügen')}>
            <Bound form={form} name="termin_beginn" />
            <Bound form={form} name="dauer" />
            <Bound form={form} name="behandlungsart" />
          </ListEntries>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: tx('Frei') }]}
            whatHappensNext={tx('Die Termine erscheinen sofort als frei und können gebucht werden.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          restartLabel={tx('Weitere Termine anlegen')}
          whatHappensNext={tx('Neue Buchungsanfragen kannst du im nächsten Ablauf bestätigen oder absagen.')}
          next={[
            { label: tx('Weitere Termine anlegen'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Buchung bestätigen oder absagen'), href: '#/intents/buchung-bestaetigen-oder-absagen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
