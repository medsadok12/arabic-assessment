import 'server-only';
import { createAdminClient } from './supabase-admin';
import { readCatalog } from './curriculum-units';

// Call after the page's account checks. Only the display catalog is shared.
// The legacy publishing URLs, permissions and admin reference stay server-side.
export async function loadUnitDirectory() {
  try {
    const { data, error } = await createAdminClient()
      .from('admin_curriculum_units')
      .select('unit_no,title,cover_webp,lessons')
      .eq('level_no', 1).order('unit_no');
    if (error) throw error;
    return readCatalog(data);
  } catch {
    console.error('Curriculum directory unavailable');
    return [];
  }
}
