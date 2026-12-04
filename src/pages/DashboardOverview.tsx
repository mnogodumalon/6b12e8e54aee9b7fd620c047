import { useMemo, useState } from 'react';
import { addDays, addMinutes, format, isAfter, isSameDay, parseISO } from 'date-fns';
import { IconCalendarPlus, IconClockQuestion, IconCalendarEvent } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { Buchungen, FreieTermine } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { dateFnsLocale, tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { CalendarWidget, useCalendar, type CalendarEvent } from '@/components/widgets/CalendarWidget';

type Filter = 'all' | 'open' | 'today';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { freieTermine, buchungen, freieTermineMap } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'buchungen') return undefined;
      if (lookupKey(top.record.fields.buchungsstatus) !== 'angefragt') return undefined;
      const go = flowActionFor('buchungen', 'buchungsstatus', top.record.record_id, 'bestaetigt');
      return go ? { label: tx('Prüfen: bestätigen oder absagen'), onClick: go } : undefined;
    },
  });
  const clock = useClock();
  const cal = useCalendar({ initialView: 'week' });
  const [therapeutin, setTherapeutin] = useState<string>('all');
  const [filter, setFilter] = useState<Filter>('all');

  const therapeutinnen = LOOKUP_OPTIONS['freie_termine']?.therapeutin ?? [];

  // Buchung → zugehöriger Termin (Therapeutin, Beginn, Dauer)
  const rows = useMemo(() => buchungen.flatMap(b => {
    const tid = extractRecordId(b.fields.termin);
    const termin = tid ? freieTermineMap.get(tid) : undefined;
    if (!termin?.fields.termin_beginn) return [];
    const status = lookupKey(b.fields.buchungsstatus) ?? 'angefragt';
    return [{ b, termin, status, start: parseISO(termin.fields.termin_beginn) }];
  }).sort((x, y) => x.start.getTime() - y.start.getTime()), [buchungen, freieTermineMap]);

  const active = rows.filter(r => r.status !== 'abgesagt');
  const open = active.filter(r => r.status === 'angefragt');
  const todayRows = active.filter(r => isSameDay(r.start, clock));

  const visible = active.filter(r => {
    if (therapeutin !== 'all' && lookupKey(r.termin.fields.therapeutin) !== therapeutin) return false;
    if (filter === 'open') return r.status === 'angefragt';
    if (filter === 'today') return isSameDay(r.start, clock);
    return true;
  });

  const events: CalendarEvent[] = visible.map(r => {
    const mins = lookupKey(r.termin.fields.dauer) === 'minuten_60' ? 60 : 30;
    return {
      id: `buchungen:${r.b.record_id}`,
      start: format(r.start, "yyyy-MM-dd'T'HH:mm"),
      end: format(addMinutes(r.start, mins), "yyyy-MM-dd'T'HH:mm"),
      title: `${r.b.fields.vorname ?? ''} ${r.b.fields.nachname ?? ''}`.trim(),
      subtitle: r.termin.fields.therapeutin?.label,
      tone: r.status === 'bestaetigt' ? 'success' : 'warning',
    };
  });

  // Freie Termine der kommenden 7 Tage (ohne aktive Buchung)
  const bookedIds = new Set(active.map(r => r.termin.record_id));
  const freeSlots = freieTermine
    .filter(t => lookupKey(t.fields.status) === 'frei' && t.fields.termin_beginn && !bookedIds.has(t.record_id))
    .map(t => ({ t, start: parseISO(t.fields.termin_beginn!) }))
    .filter(x => isAfter(x.start, clock) && x.start < addDays(clock, 7))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const fmt = (d: Date) => format(d, 'EEE dd.MM. HH:mm', { locale: dateFnsLocale() });
  const nameOf = (b: Buchungen) => `${b.fields.vorname ?? ''} ${b.fields.nachname ?? ''}`.trim();

  const openFlowCreate = () => { window.location.hash = '/intents/freie-termine-anlegen'; };

  const contextLine = open.length > 0
    ? tx`${namen(open.map(r => r.b.fields.vorname ?? nameOf(r.b)))} wartet auf deine Bestätigung — ${countOf('buchungen', open.length, appLabel('buchungen'))} offen.`
    : todayRows.length > 0
      ? tx`Heute kommen ${namen(todayRows.map(r => r.b.fields.vorname ?? nameOf(r.b)))}.`
      : freeSlots.length > 0
        ? tx`Alles bestätigt — nächster freier Termin: ${fmt(freeSlots[0].start)} (${freeSlots[0].t.fields.therapeutin?.label ?? ''}).`
        : tx`Keine offenen Anfragen — lege neue freie Termine an, damit Patienten buchen können.`;

  const openB = (id: string) => {
    const r = rows.find(x => x.b.record_id === id);
    if (r) crud.buchungen.openDetail(r.b);
  };
  const freeRecord = (id: string): FreieTermine | undefined => freieTermine.find(t => t.record_id === id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <Button onClick={openFlowCreate} className="w-full sm:w-auto">
          <IconCalendarPlus size={16} className="shrink-0" />
          {tx('Freie Termine anlegen')}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={therapeutin === 'all' ? 'default' : 'outline'} onClick={() => setTherapeutin('all')}>
          {tx('Alle Therapeutinnen')}
        </Button>
        {therapeutinnen.map(o => (
          <Button key={o.key} size="sm" variant={therapeutin === o.key ? 'default' : 'outline'}
            onClick={() => setTherapeutin(therapeutin === o.key ? 'all' : o.key)}>
            {o.label}
          </Button>
        ))}
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Offene Anfragen')}
              value={open.length}
              icon={<IconClockQuestion size={18} className="text-muted-foreground" />}
              tone={open.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => f === 'open' ? 'all' : 'open')}
              active={filter === 'open'}
            />
            <StatStripItem
              title={tx('Heute')}
              value={todayRows.length}
              icon={<IconCalendarEvent size={18} className="text-muted-foreground" />}
              onClick={() => setFilter(f => f === 'today' ? 'all' : 'today')}
              active={filter === 'today'}
            />
          </StatStrip>
        }
        primary={
          <CalendarWidget
            events={events}
            view={cal.view}
            referenceDate={cal.cursor}
            locale={dateFnsLocale()}
            onViewChange={cal.setView}
            onCursorChange={cal.setCursor}
            weekDays={5}
            onEventClick={ev => openB(ev.id.split(':')[1] ?? '')}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Offene Buchungsanfragen')}
              items={open.map(r => {
                const go = flowActionFor('buchungen', 'buchungsstatus', r.b.record_id, 'bestaetigt');
                return {
                  id: r.b.record_id,
                  title: nameOf(r.b),
                  secondLine: (
                    <>
                      <span className="font-medium text-amber-600">{tx('Angefragt')}</span>
                      <span className="text-muted-foreground"> · {fmt(r.start)} · {r.termin.fields.therapeutin?.label}</span>
                    </>
                  ),
                  action: go ? { label: tx('Prüfen'), onClick: go } : undefined,
                };
              })}
              onItemClick={openB}
              empty={{ text: tx('Keine offenen Anfragen — alles bearbeitet.') }}
            />
            <WorkList
              title={tx('Noch frei in den nächsten 7 Tagen')}
              items={freeSlots.map(x => ({
                id: x.t.record_id,
                title: fmt(x.start),
                secondLine: (
                  <span className="text-muted-foreground">
                    {x.t.fields.therapeutin?.label} · {x.t.fields.behandlungsart?.label} · {x.t.fields.dauer?.label}
                  </span>
                ),
              }))}
              onItemClick={id => { const t = freeRecord(id); if (t) crud.freieTermine.openDetail(t); }}
              empty={{ text: tx('Keine freien Termine in der kommenden Woche.'), action: { label: tx('Freie Termine anlegen'), onClick: openFlowCreate } }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
