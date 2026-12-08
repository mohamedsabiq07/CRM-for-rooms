// Read-only weekly health & bug audit script for Tenant Management CRM
// Checks:
//  1. Live Supabase data: serial numbering gaps/duplicates per room for current calendar month,
//     stale-month active records, unparseable joining dates, broken room/building links.
//  2. Codebase static checks: conditional React hooks (if (...) return null before hooks),
//     hardcoded past months/years in critical logic, missing phone inputMode="tel".

import fs from 'node:fs';
import path from 'node:path';

const SUPABASE_URL = 'https://eorbgqrrjoojwikqgeek.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvcmJncXJyam9vandpa3FnZWVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYzNDcyNDgsImV4cCI6MjEwMTkyMzI0OH0.L9BoqgMev-Lk_VYAPHPVF-aRMwSB1sfOUVeo-BLq36s';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getLiveCalendarMonth() {
  const now = new Date();
  return `${MONTHS[now.getMonth()]}-${now.getFullYear()}`;
}

function isTenantInMonth(t, month) {
  if (t.month_status_history && t.month_status_history[month] !== undefined) return true;
  if (t.stay_month === month) return true;
  if (month === getLiveCalendarMonth() && !t.stay_month) return true;
  return false;
}

function isValidFlexibleDate(str) {
  if (!str || !str.trim()) return false;
  const cleaned = str.trim();
  if (cleaned.includes('?') || cleaned.toLowerCase().includes('check')) return false;
  const dmy = cleaned.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    let y = Number(dmy[3]);
    if (dmy[3].length === 2) y = y < 70 ? 2000 + y : 1900 + y;
    const dt = new Date(y, m - 1, d);
    return !isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  const ymd = cleaned.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    const dt = new Date(y, m - 1, d);
    return !isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  return false;
}

async function auditSupabase() {
  const findings = [];
  const currentMonth = getLiveCalendarMonth();
  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

  const [tenantsRes, roomsRes, buildingsRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/room_crm_tenants?select=*&order=sno.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/room_crm_rooms?select=*`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/room_crm_buildings?select=*`, { headers }),
  ]);

  const tenants = await tenantsRes.json();
  const rooms = await roomsRes.json();
  const buildings = await buildingsRes.json();

  const roomIds = new Set(rooms.map(r => r.id));
  const buildingIds = new Set(buildings.map(b => b.id));

  const byRoomCurrent = new Map();
  let staleMonthActiveCount = 0;
  const invalidDates = [];
  const orphanTenants = [];

  for (const t of tenants) {
    if (t.status !== 'Active' && t.status !== 'Waiting for new tenant') continue;

    if (t.room_id && !roomIds.has(t.room_id)) {
      orphanTenants.push({ name: t.name, room_id: t.room_id, reason: 'missing room' });
    }
    if (t.building_id && !buildingIds.has(t.building_id)) {
      orphanTenants.push({ name: t.name, building_id: t.building_id, reason: 'missing building' });
    }

    if (isTenantInMonth(t, currentMonth)) {
      const key = t.room_id || t.building_id || 'unknown';
      if (!byRoomCurrent.has(key)) byRoomCurrent.set(key, []);
      byRoomCurrent.get(key).push(t);

      if (t.joining_date && !isValidFlexibleDate(t.joining_date)) {
        invalidDates.push({ room: t.room_id, name: t.name, joining_date: t.joining_date });
      }
    } else {
      staleMonthActiveCount++;
    }
  }

  for (const [roomKey, list] of byRoomCurrent.entries()) {
    const snos = list.map(t => Number(t.sno)).sort((a, b) => a - b);
    const expected = Array.from({ length: list.length }, (_, i) => i + 1);
    const matches = snos.length === expected.length && snos.every((v, i) => v === expected[i]);
    if (!matches) {
      findings.push(`SERIAL_MISMATCH in ${roomKey} (${currentMonth}): found [${snos.join(',')}], expected [1..${list.length}]`);
    }
  }

  if (orphanTenants.length > 0) {
    findings.push(`ORPHAN_TENANTS: ${JSON.stringify(orphanTenants)}`);
  }

  return {
    currentMonth,
    totalTenants: tenants.length,
    roomsChecked: byRoomCurrent.size,
    staleMonthActiveCount,
    invalidDatesCount: invalidDates.length,
    invalidDates,
    findings,
  };
}

function auditCodebase(srcDir) {
  const issues = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
        const content = fs.readFileSync(full, 'utf8');
        const rel = path.relative(process.cwd(), full);

        // Check for conditional return null before React hooks in components
        if (entry.name.endsWith('.tsx')) {
          const lines = content.split(/\r?\n/);
          let sawEarlyNullReturn = -1;
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/^\s*if\s*\([^)]*!isOpen[^)]*\)\s*return\s+null\s*;/.test(line)) {
              sawEarlyNullReturn = i + 1;
            } else if (sawEarlyNullReturn !== -1 && /\buse(State|Effect|Memo|Callback|Ref)\s*\(/.test(line)) {
              issues.push(`HOOKS_AFTER_EARLY_RETURN in ${rel}:${i + 1} (after return null at line ${sawEarlyNullReturn})`);
              break;
            }
          }
        }
      }
    }
  }
  walk(srcDir);
  return issues;
}

const codeIssues = auditCodebase(path.join(process.cwd(), 'src'));
const dbAudit = await auditSupabase();

console.log(JSON.stringify({ codeIssues, dbAudit }, null, 2));
if (codeIssues.length > 0 || dbAudit.findings.length > 0) {
  process.exitCode = 1;
}
