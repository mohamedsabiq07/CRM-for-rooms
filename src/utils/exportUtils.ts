import * as XLSX from 'xlsx';
import { Tenant, FlatItem, LocationItem } from '../types/crm';
import { calculateStayDuration, getTenantStatusForMonth, isTenantInMonth, getLiveCalendarMonth } from './dateUtils';
import { isTenantInPartition } from './tenantConversion';
import { compareTenantsForSequence } from './tenantSequencer';

export function exportFlatToExcel(
  flat: FlatItem,
  location: LocationItem | undefined,
  tenants: Tenant[],
  selectedMonth: string = getLiveCalendarMonth(),
  roomId?: string
) {
  // Filter active/waiting tenants for this room (or building) in the selected month, sorted in display order
  const flatTenants = tenants
    .filter(t => {
      const matchesProperty = roomId
        ? (t.roomId === roomId || (!t.roomId && (t.buildingId === flat.id || t.flatId === flat.id)))
        : (t.buildingId === flat.id || t.flatId === flat.id);
      return (
        matchesProperty &&
        (t.status === 'Active' || t.status === 'Waiting for new tenant') &&
        isTenantInMonth(t, selectedMonth)
      );
    })
    .sort(compareTenantsForSequence);

  const rows = flatTenants.map((t, idx) => ({
    'Sno': idx + 1,
    'Section': t.section,
    'Partition': (t.partition || '').toUpperCase(),
    'Tenants': t.name,
    'Place': t.place,
    'Deposit (AED)': Number(t.deposit) || 0,
    'Joining date': t.joiningDate,
    'Rent (AED)': t.rentAmount,
    'Stay Duration': calculateStayDuration(t.joiningDate, t.leavingDate),
    'Cu/k (Cupboard)': t.cupboardKey ? 'Yes' : 'No',
    'D/k (Door)': t.doorKey ? 'Yes' : 'No',
    'P/k (Partition)': isTenantInPartition(t) ? (t.partitionKey ? 'Yes' : 'No') : '-',
    [`${selectedMonth} / Status`]: getTenantStatusForMonth(t, selectedMonth),
    'Remarks': t.remarks,
    'Phone': t.phone
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, flat.name.substring(0, 30));

  const fileName = `${location ? location.name + '_' : ''}${flat.name.replace(/\s+/g, '_')}_Tenants_${selectedMonth}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportAllDataToJson(locations: LocationItem[], flats: FlatItem[], tenants: Tenant[]) {
  const data = {
    exportedAt: new Date().toISOString(),
    locations,
    flats,
    tenants
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `room_crm_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
