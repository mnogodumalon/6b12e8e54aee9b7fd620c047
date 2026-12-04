// Generated from the plan — the page „termin-buchen“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useTerminBuchenPage } from '@/lib/journey/pages/TerminBuchen';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function TerminBuchen() {
  return <DesignedPage slug="termin-buchen" blocks={PAGE_BLOCKS['termin-buchen']} page={useTerminBuchenPage()} draw={DRAW} />;
}
