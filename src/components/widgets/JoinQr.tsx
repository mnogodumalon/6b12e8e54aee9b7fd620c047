/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <TerminBuchenQr size="34vh" />   → #/public/termin-buchen (one link for everybody)
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „termin-buchen“ — one link for everybody — Neupatienten sehen die noch freien Termine nach Tag gruppiert, filtern nach Behandlungsart und buchen einen Termin ohne Login. Nur freie Termine sind sichtbar u */
export function TerminBuchenQr(qr: QrProps) {
  return <PublicPageQr entity="" recordId={null} page="termin-buchen" {...qr} />;
}
export function useTerminBuchenLink() {
  return usePublicPageLink('', null, 'termin-buchen');
}
