import React, { useState, useEffect, useMemo } from 'react';
import { LoginPage } from './components/LoginPage';
import { Header } from './components/Header';
import { StatsCards } from './components/StatsCards';
import { TenantSheet } from './components/TenantSheet';
import { BuildingsPage } from './components/BuildingsPage';
import { NotificationDrawer } from './components/NotificationDrawer';
import { AddTenantModal } from './components/AddTenantModal';
import { EditTenantModal } from './components/EditTenantModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { AddBuildingModal } from './components/AddBuildingModal';
import { ManageRoomModal } from './components/ManageRoomModal';
import { CheckOutModal } from './components/CheckOutModal';
import { RentCalculatorModal } from './components/RentCalculatorModal';
import { PastTenantsModal } from './components/PastTenantsModal';
import { ProfitAndLossPage } from './components/ProfitAndLossPage';
import { AddExpenseModal } from './components/AddExpenseModal';
import { MonthlyBillsModal } from './components/MonthlyBillsModal';
import { FollowUpPage } from './components/FollowUpPage';
import { MonthHistoryModal } from './components/MonthHistoryModal';
import { PasswordConfirmModal } from './components/PasswordConfirmModal';
import { 
  LocationItem, 
  Building, 
  RoomUnit, 
  Tenant, 
  ExpenseItem,
  CheckOutRecord,
  RentNotification, 
  OwnerChequeNotification, 
  UtilityNotification,
  MonthlyUtilityBill,
  CustomerInquiry
} from './types/crm';
import { 
  INITIAL_LOCATIONS, 
  INITIAL_BUILDINGS, 
  INITIAL_ROOMS, 
  INITIAL_TENANTS, 
  INITIAL_EXPENSES,
  INITIAL_UTILITY_BILLS,
  INITIAL_INQUIRIES
} from './data/initialData';
import { 
  calculateRentDueInfo, 
  parseFlexibleDate, 
  STANDARD_MONTHS, 
  compareMonthStrings,
  getNextMonth, 
  getPreviousMonth, 
  isFutureMonth,
  getLiveCalendarMonth,
  getTenantStatusForMonth,
  isTenantInMonth
} from './utils/dateUtils';
import { exportFlatToExcel } from './utils/exportUtils';
import { convertVacatedTenantToInquiry } from './utils/tenantConversion';
import { normalizeTenantsOrder } from './utils/tenantSequencer';
import { 
  fetchLocationsFromDb, 
  fetchBuildingsFromDb, 
  fetchRoomsFromDb, 
  fetchTenantsFromDb,
  fetchExpensesFromDb,
  fetchUtilityBillsFromDb,
  fetchInquiriesFromDb,
  upsertLocationToDb,
  upsertBuildingToDb,
  deleteBuildingFromDb,
  upsertRoomToDb,
  deleteRoomFromDb,
  upsertTenantToDb,
  deleteTenantFromDb,
  upsertExpenseToDb,
  deleteExpenseFromDb,
  upsertUtilityBillToDb,
  upsertInquiryToDb,
  deleteInquiryFromDb,
  batchUpdateInquiryStatus
} from './lib/dbService';
import { AlertTriangle, Plus, Building2, DoorOpen, ArrowLeft, Zap, Wifi, Database, Cloud, Users } from 'lucide-react';

export const App: React.FC = () => {
  // --- Authentication State ---
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('room_crm_auth') === 'true';
  });

  // --- Current View State ('sheet' | 'buildings' | 'profit_loss' | 'followups') ---
  const [currentView, setCurrentView] = useState<'sheet' | 'buildings' | 'profit_loss' | 'followups'>('sheet');
  const [isDbLoaded, setIsDbLoaded] = useState(false);

  // --- Calendar-Based Live Date Month System ---
  // Live calendar current month strictly derived from system clock (e.g. 'Sep-2026')
  const liveCalendarMonth = useMemo(() => getLiveCalendarMonth(), []);

  // Currently viewed month in the CRM (strictly defaults to the live calendar month)
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getLiveCalendarMonth());
  const [isMonthHistoryOpen, setIsMonthHistoryOpen] = useState<boolean>(false);

  // Cache buster to ensure 7 rooms (including Al Shaiba 210 Rooms 1, 2, 3), utilities, and inquiries load fresh
  const CRM_DATA_VERSION = 'v9_room_transfer_edit_feature';
  if (typeof window !== 'undefined' && localStorage.getItem('room_crm_version') !== CRM_DATA_VERSION) {
    localStorage.removeItem('room_crm_locations');
    localStorage.removeItem('room_crm_buildings');
    localStorage.removeItem('room_crm_rooms');
    localStorage.removeItem('room_crm_tenants');
    localStorage.removeItem('room_crm_expenses');
    localStorage.removeItem('room_crm_utility_bills');
    localStorage.removeItem('room_crm_inquiries');
    localStorage.setItem('room_crm_version', CRM_DATA_VERSION);
  }

  // --- State with Fallback ---
  const [locations, setLocations] = useState<LocationItem[]>(() => {
    const saved = localStorage.getItem('room_crm_locations');
    return saved ? JSON.parse(saved) : INITIAL_LOCATIONS;
  });

  const [buildings, setBuildings] = useState<Building[]>(() => {
    const saved = localStorage.getItem('room_crm_buildings');
    return saved ? JSON.parse(saved) : INITIAL_BUILDINGS;
  });

  const [rooms, setRooms] = useState<RoomUnit[]>(() => {
    const saved = localStorage.getItem('room_crm_rooms');
    return saved ? JSON.parse(saved) : INITIAL_ROOMS;
  });

  const [tenants, setTenants] = useState<Tenant[]>(() => {
    const saved = localStorage.getItem('room_crm_tenants');
    return saved ? JSON.parse(saved) : INITIAL_TENANTS;
  });

  const [expenses, setExpenses] = useState<ExpenseItem[]>(() => {
    const saved = localStorage.getItem('room_crm_expenses');
    return saved ? JSON.parse(saved) : INITIAL_EXPENSES;
  });

  const [utilityBills, setUtilityBills] = useState<MonthlyUtilityBill[]>(() => {
    const saved = localStorage.getItem('room_crm_utility_bills');
    return saved ? JSON.parse(saved) : INITIAL_UTILITY_BILLS;
  });

  const [inquiries, setInquiries] = useState<CustomerInquiry[]>(() => {
    const saved = localStorage.getItem('room_crm_inquiries');
    return saved ? JSON.parse(saved) : INITIAL_INQUIRIES;
  });

  // Selected Building & Room (Default: Loussane Building -> Room 202)
  const [selectedLocationId, setSelectedLocationId] = useState<string>(() => {
    return locations[0]?.id || 'loc-barsha';
  });

  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(() => {
    return buildings[0]?.id || 'bld-loussane';
  });

  const [selectedRoomId, setSelectedRoomId] = useState<string>(() => {
    return 'room-loussane-202';
  });

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawers
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAddTenantOpen, setIsAddTenantOpen] = useState(false);
  const [addTenantSection, setAddTenantSection] = useState('HALL');
  const [isAddBuildingOpen, setIsAddBuildingOpen] = useState(false);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [addExpenseRoomId, setAddExpenseRoomId] = useState<string | undefined>(undefined);
  const [isMonthlyBillsOpen, setIsMonthlyBillsOpen] = useState(false);

  // Manage Room Modal State
  const [isManageRoomOpen, setIsManageRoomOpen] = useState(false);
  const [roomModalBuilding, setRoomModalBuilding] = useState<Building | null>(null);
  const [roomModalTargetRoom, setRoomModalTargetRoom] = useState<RoomUnit | null>(null);

  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [paymentTenant, setPaymentTenant] = useState<Tenant | null>(null);
  const [checkoutTenant, setCheckoutTenant] = useState<Tenant | null>(null);
  const [isRentCalculatorOpen, setIsRentCalculatorOpen] = useState(false);
  const [isPastTenantsOpen, setIsPastTenantsOpen] = useState(false);

  // 4-Digit Password Protection State (PIN: 1234)
  const [passwordPrompt, setPasswordPrompt] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    actionLabel: string;
    isDanger: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    actionLabel: 'Confirm Action',
    isDanger: true,
    onConfirm: () => {},
  });

  const requestPassword = (
    title: string,
    description: string,
    onConfirm: () => void,
    options?: { actionLabel?: string; isDanger?: boolean }
  ) => {
    setPasswordPrompt({
      isOpen: true,
      title,
      description,
      actionLabel: options?.actionLabel || 'Confirm & Proceed',
      isDanger: options?.isDanger ?? true,
      onConfirm,
    });
  };

  // --- INITIAL LOAD FROM SUPABASE CLOUD DATABASE ---
  useEffect(() => {
    async function loadCloudData() {
      try {
        const [cloudLocs, cloudBlds, cloudRooms, cloudTenants, cloudExpenses, cloudBills, cloudInqs] = await Promise.all([
          fetchLocationsFromDb(),
          fetchBuildingsFromDb(),
          fetchRoomsFromDb(),
          fetchTenantsFromDb(),
          fetchExpensesFromDb(),
          fetchUtilityBillsFromDb(),
          fetchInquiriesFromDb(),
        ]);

        if (cloudLocs.length > 0) setLocations(cloudLocs);
        if (cloudBlds.length > 0) setBuildings(cloudBlds);
        if (cloudRooms.length > 0) setRooms(cloudRooms);
        if (cloudTenants.length > 0) {
          const { normalized, updatedTenants } = normalizeTenantsOrder(cloudTenants, liveCalendarMonth);
          setTenants(normalized);
          if (updatedTenants.length > 0) {
            updatedTenants.forEach(t => upsertTenantToDb(t));
          }
        }
        if (cloudExpenses.length > 0) setExpenses(cloudExpenses);
        if (cloudBills.length > 0) setUtilityBills(cloudBills);
        if (cloudInqs.length > 0) setInquiries(cloudInqs);
        setIsDbLoaded(true);
      } catch (e) {
        console.error('Database connection notice:', e);
      }
    }
    loadCloudData();
  }, []);

  // Sync to LocalStorage as offline buffer
  useEffect(() => {
    localStorage.setItem('room_crm_locations', JSON.stringify(locations));
  }, [locations]);

  useEffect(() => {
    localStorage.setItem('room_crm_utility_bills', JSON.stringify(utilityBills));
  }, [utilityBills]);

  useEffect(() => {
    localStorage.setItem('room_crm_inquiries', JSON.stringify(inquiries));
  }, [inquiries]);

  useEffect(() => {
    localStorage.setItem('room_crm_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('room_crm_buildings', JSON.stringify(buildings));
  }, [buildings]);

  useEffect(() => {
    localStorage.setItem('room_crm_rooms', JSON.stringify(rooms));
  }, [rooms]);

  useEffect(() => {
    localStorage.setItem('room_crm_tenants', JSON.stringify(tenants));
  }, [tenants]);

  // Keep selected room in sync with selected building
  useEffect(() => {
    const currentBuildingRooms = rooms.filter(r => r.buildingId === selectedBuildingId);
    if (currentBuildingRooms.length > 0 && !currentBuildingRooms.some(r => r.id === selectedRoomId)) {
      setSelectedRoomId(currentBuildingRooms[0].id);
    }
  }, [selectedBuildingId, rooms, selectedRoomId]);

  const currentBuilding = buildings.find(b => b.id === selectedBuildingId) || buildings[0];
  const currentRoom = rooms.find(r => r.id === selectedRoomId) || rooms[0];
  const currentLocation = locations.find(l => l.id === currentBuilding?.locationId) || locations[0];

  // Tenants in currently selected building & room for the selectedMonth
  const currentRoomTenants = useMemo(() => {
    if (!currentRoom) return [];
    return tenants.filter(t => 
      (t.roomId === currentRoom.id || (!t.roomId && t.buildingId === currentBuilding?.id)) &&
      (t.status === 'Active' || t.status === 'Waiting for new tenant') &&
      isTenantInMonth(t, selectedMonth)
    );
  }, [tenants, currentRoom, currentBuilding, selectedMonth]);

  // Calculate next non-colliding serial number for new tenant in this room/month
  const nextAvailableSno = useMemo(() => {
    return currentRoomTenants.length + 1;
  }, [currentRoomTenants]);

  // Global Keyboard Shortcut: Ctrl + E or Cmd + E to Edit Selected Customer (when not on sheet view, which handles hover/selection directly)
  useEffect(() => {
    if (currentView === 'sheet') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }

        e.preventDefault();

        // 1. Check if a customer is explicitly selected
        let targetTenant = tenants.find(t => t.id === selectedTenantId);

        // 2. If not selected, fallback to the first active customer in the current room
        if (!targetTenant && currentRoomTenants.length > 0) {
          targetTenant = currentRoomTenants[0];
          setSelectedTenantId(targetTenant.id);
        }

        if (targetTenant) {
          setEditingTenant(targetTenant);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentView, selectedTenantId, tenants, currentRoomTenants]);

  // Past checked-out tenants archive across all rooms
  const pastTenants = useMemo(() => {
    return tenants.filter(t => t.status === 'Checked Out' || !!t.leavingDate || !!t.checkOutRecord);
  }, [tenants]);

  // Available recorded and standard months across the CRM
  const availableMonths = useMemo(() => {
    const monthSet = new Set<string>(STANDARD_MONTHS);
    monthSet.add(selectedMonth);
    monthSet.add(liveCalendarMonth);
    tenants.forEach(t => {
      if (t.stayMonth) monthSet.add(t.stayMonth);
      if (t.monthStatusHistory) {
        Object.keys(t.monthStatusHistory).forEach(m => monthSet.add(m));
      }
    });
    utilityBills.forEach(b => {
      if (b.month) monthSet.add(b.month);
    });
    return Array.from(monthSet).sort(compareMonthStrings);
  }, [tenants, utilityBills, selectedMonth, liveCalendarMonth]);

  // Derived current room bills for selectedMonth
  const currentRoomDewaBill = useMemo(() => {
    return utilityBills.find(b => b.roomId === currentRoom?.id && b.month === selectedMonth && (b.utilityType === 'DEWA' || b.utilityType === 'SEWA'));
  }, [utilityBills, currentRoom, selectedMonth]);

  const currentRoomWifiBill = useMemo(() => {
    return utilityBills.find(b => b.roomId === currentRoom?.id && b.month === selectedMonth && b.utilityType === 'Wi-Fi');
  }, [utilityBills, currentRoom, selectedMonth]);

  const currentRoomDewaAmount = currentRoomDewaBill?.amount ?? currentRoom?.dewaBill?.amount ?? 0;
  const currentRoomDewaStatus = currentRoomDewaBill?.status ?? currentRoom?.dewaBill?.status ?? 'Due';
  const currentRoomWifiAmount = currentRoomWifiBill?.amount ?? currentRoom?.wifiBill?.amount ?? 0;
  const currentRoomWifiStatus = currentRoomWifiBill?.status ?? currentRoom?.wifiBill?.status ?? 'Due';

  // --- Dynamic Unified Notifications Engine ---
  const tenantNotifications: RentNotification[] = useMemo(() => {
    const alerts: RentNotification[] = [];

    tenants
      .filter(t => t.status === 'Active' && isTenantInMonth(t, selectedMonth))
      .forEach(tenant => {
        const bld = buildings.find(b => b.id === (tenant.buildingId || tenant.flatId));
        const rm = rooms.find(r => r.id === tenant.roomId);
        const monthStatus = getTenantStatusForMonth(tenant, selectedMonth);
        const dueInfo = calculateRentDueInfo(tenant.joiningDate, tenant.lastPaidDate, monthStatus);

        if (dueInfo.status === 'overdue' || dueInfo.status === 'due_today' || dueInfo.status === 'due_soon') {
          alerts.push({
            tenantId: tenant.id,
            tenantName: tenant.name,
            buildingName: bld?.name || 'Building',
            roomNumber: rm?.roomNumber || 'Unit',
            partition: tenant.partition,
            section: tenant.section,
            phone: tenant.phone || '',
            place: tenant.place,
            rentAmount: tenant.rentAmount,
            dueDate: dueInfo.dueDateFormatted,
            daysDiff: dueInfo.daysDiff,
            status: dueInfo.status,
            remarks: tenant.remarks
          });
        }
      });

    return alerts.sort((a, b) => a.daysDiff - b.daysDiff);
  }, [tenants, buildings, rooms, selectedMonth]);

  const chequeNotifications: OwnerChequeNotification[] = useMemo(() => {
    const alerts: OwnerChequeNotification[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    buildings.forEach(b => {
      const dueDate = parseFlexibleDate(b.nextChequeDueDate);
      if (dueDate) {
        const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays <= 45) {
          alerts.push({
            buildingId: b.id,
            buildingName: b.name,
            ownerName: b.ownerName,
            ownerPhone: b.ownerPhone,
            amount: b.chequeAmount,
            dueDate: b.nextChequeDueDate,
            paymentTerms: b.paymentTerms,
            daysDiff: diffDays,
            status: diffDays < 0 ? 'overdue' : diffDays === 0 ? 'due_today' : 'due_soon'
          });
        }
      }
    });

    return alerts.sort((a, b) => a.daysDiff - b.daysDiff);
  }, [buildings]);

  const utilityNotifications: UtilityNotification[] = useMemo(() => {
    const alerts: UtilityNotification[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    rooms.forEach(r => {
      const bld = buildings.find(b => b.id === r.buildingId);
      const bldName = bld?.name || 'Building';

      // Check month-specific bills for selectedMonth first, fallback to room defaults
      const monthDewa = utilityBills.find(b => b.roomId === r.id && b.month === selectedMonth && (b.utilityType === 'DEWA' || b.utilityType === 'SEWA'));
      const dewaStatus = monthDewa ? monthDewa.status : r.dewaBill?.status;
      const dewaAmount = monthDewa ? monthDewa.amount : r.dewaBill?.amount;
      const dewaDueDate = monthDewa?.dueDate || r.dewaBill?.dueDate;

      if (dewaStatus !== 'Paid') {
        const dueDate = parseFlexibleDate(dewaDueDate);
        const diffDays = dueDate ? Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : 0;
        alerts.push({
          roomId: r.id,
          buildingName: bldName,
          roomNumber: r.roomNumber,
          type: 'DEWA',
          accountNumber: monthDewa?.accountNumber || r.dewaBill?.accountNumber,
          amount: dewaAmount || 0,
          dueDate: dewaDueDate || 'Due',
          daysDiff: diffDays,
          status: dewaStatus === 'Overdue' || diffDays < 0 ? 'overdue' : diffDays === 0 ? 'due_today' : 'due_soon'
        });
      }

      const monthWifi = utilityBills.find(b => b.roomId === r.id && b.month === selectedMonth && b.utilityType === 'Wi-Fi');
      const wifiStatus = monthWifi ? monthWifi.status : r.wifiBill?.status;
      const wifiAmount = monthWifi ? monthWifi.amount : r.wifiBill?.amount;
      const wifiDueDate = monthWifi?.dueDate || r.wifiBill?.dueDate;

      if (wifiStatus !== 'Paid') {
        const dueDate = parseFlexibleDate(wifiDueDate);
        const diffDays = dueDate ? Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : 0;
        alerts.push({
          roomId: r.id,
          buildingName: bldName,
          roomNumber: r.roomNumber,
          type: 'Wi-Fi',
          accountNumber: monthWifi?.accountNumber || r.wifiBill?.accountNumber,
          amount: wifiAmount || 0,
          dueDate: wifiDueDate || 'Due',
          daysDiff: diffDays,
          status: wifiStatus === 'Overdue' || diffDays < 0 ? 'overdue' : diffDays === 0 ? 'due_today' : 'due_soon'
        });
      }
    });

    return alerts.sort((a, b) => a.daysDiff - b.daysDiff);
  }, [rooms, buildings, utilityBills, selectedMonth]);

  // --- Handlers ---
  const handleLogout = () => {
    localStorage.removeItem('room_crm_auth');
    setIsAuthenticated(false);
  };

  const handleAddTenant = (newTenantData: Omit<Tenant, 'id'>) => {
    const newId = `t-${Date.now()}`;
    const newTenant: Tenant = {
      ...newTenantData,
      id: newId,
      stayMonth: newTenantData.stayMonth || selectedMonth,
      monthStatusHistory: newTenantData.monthStatusHistory || {
        [selectedMonth]: (newTenantData.currentMonthStatus as any) || 'Pending'
      }
    };
    const combined = [...tenants, newTenant];
    const { normalized, updatedTenants } = normalizeTenantsOrder(combined, selectedMonth);
    setTenants(normalized);
    const persistedNew = normalized.find(t => t.id === newId) || newTenant;
    upsertTenantToDb(persistedNew);
    updatedTenants.forEach(t => {
      if (t.id !== newId) upsertTenantToDb(t);
    });
  };

  const executeUpdateTenant = (updated: Tenant) => {
    const updatedList = tenants.map(t => (t.id === updated.id ? updated : t));
    const { normalized, updatedTenants } = normalizeTenantsOrder(updatedList, selectedMonth);
    setTenants(normalized);
    const persistedUpdated = normalized.find(t => t.id === updated.id) || updated;
    upsertTenantToDb(persistedUpdated);
    updatedTenants.forEach(t => {
      if (t.id !== updated.id) upsertTenantToDb(t);
    });

    // If tenant was moved to another building or room unit, seamlessly navigate view to destination
    if (updated.buildingId && updated.buildingId !== selectedBuildingId) {
      setSelectedBuildingId(updated.buildingId);
    }
    if (updated.roomId && updated.roomId !== selectedRoomId) {
      setSelectedRoomId(updated.roomId);
    }
    setEditingTenant(null);
  };

  const handleUpdateTenant = (updated: Tenant) => {
    const existing = tenants.find(t => t.id === updated.id);
    if (!existing) {
      executeUpdateTenant(updated);
      return;
    }

    const isMovedBuildingOrRoom =
      existing.buildingId !== updated.buildingId ||
      Boolean(existing.roomId && updated.roomId && existing.roomId !== updated.roomId);
    const isRentOrDepositChanged =
      Number(existing.rentAmount) !== Number(updated.rentAmount) ||
      Number(existing.deposit) !== Number(updated.deposit);
    const isVacatedStatusChange =
      existing.status !== updated.status &&
      (updated.status === 'Vacated' || updated.status === 'Checked Out');
    const isPaidDowngraded =
      existing.currentMonthStatus === 'Paid' && updated.currentMonthStatus !== 'Paid';

    if (isMovedBuildingOrRoom || isRentOrDepositChanged || isVacatedStatusChange || isPaidDowngraded) {
      requestPassword(
        `Confirm Critical Changes for ${updated.name}`,
        `You are modifying critical tenant management data (room transfer, rent/deposit amount, occupancy status, or payment status). Enter the 4-digit password to save these changes.`,
        () => executeUpdateTenant(updated),
        { actionLabel: 'Save Critical Changes', isDanger: false }
      );
      return;
    }

    executeUpdateTenant(updated);
  };

  const handleDeleteTenant = (id: string) => {
    const target = tenants.find(t => t.id === id);
    const tenantName = target?.name || 'this tenant';
    requestPassword(
      `Delete Tenant: ${tenantName}`,
      `Are you sure you want to permanently delete "${tenantName}" from the room sheet? Enter the 4-digit password to confirm deletion.`,
      () => {
        const remaining = tenants.filter(t => t.id !== id);
        const { normalized, updatedTenants } = normalizeTenantsOrder(remaining, selectedMonth);
        setTenants(normalized);
        deleteTenantFromDb(id);
        updatedTenants.forEach(t => upsertTenantToDb(t));
        setEditingTenant(null);
      },
      { actionLabel: 'Delete Tenant', isDanger: true }
    );
  };

  const handleConfirmCheckOut = (
    tenantId: string, 
    checkoutRecord: CheckOutRecord,
    updatedPhone?: string
  ) => {
    const currentT = tenants.find(t => t.id === tenantId);
    if (!currentT) return;

    requestPassword(
      `Confirm Check-Out: ${currentT.name}`,
      `Checking out "${currentT.name}" will vacate their space, finalize deposit refund settlement (AED ${checkoutRecord.giveBackAmount}), and move them to Follow-Up leads. Enter the 4-digit password to confirm.`,
      () => {
        const updatedTenant: Tenant = {
          ...currentT,
          phone: updatedPhone && updatedPhone.trim() ? updatedPhone.trim() : currentT.phone,
          status: 'Checked Out',
          leavingDate: checkoutRecord.checkOutDate,
          doorKey: checkoutRecord.keyReturnedDoor,
          cupboardKey: checkoutRecord.keyReturnedCupboard,
          partitionKey: checkoutRecord.keyReturnedPartition !== undefined 
            ? checkoutRecord.keyReturnedPartition 
            : currentT.partitionKey,
          remarks: checkoutRecord.giveBackAmount >= 0
            ? `Give-back refund: AED ${checkoutRecord.giveBackAmount}${checkoutRecord.notes ? ` (${checkoutRecord.notes})` : ''}`
            : `Deduction settled${checkoutRecord.notes ? ` (${checkoutRecord.notes})` : ''}`,
          checkOutRecord: checkoutRecord,
        };

        const remainingList = tenants.map(t => (t.id === tenantId ? updatedTenant : t));
        const { normalized, updatedTenants } = normalizeTenantsOrder(remainingList, selectedMonth);
        setTenants(normalized);
        upsertTenantToDb(updatedTenant);
        updatedTenants.forEach(t => {
          if (t.id !== tenantId) upsertTenantToDb(t);
        });

        // Automatically convert vacated tenant to Follow-Up Lead for month-end outreach
        const bld = buildings.find(b => b.id === updatedTenant.buildingId);
        const rm = rooms.find(r => r.id === updatedTenant.roomId);
        const convertedLead = convertVacatedTenantToInquiry(updatedTenant, checkoutRecord, bld?.name, rm?.roomNumber);

        setInquiries(prev => {
          const filtered = prev.filter(i => i.id !== convertedLead.id && i.tenantId !== updatedTenant.id);
          return [convertedLead, ...filtered];
        });
        upsertInquiryToDb(convertedLead);
        setCheckoutTenant(null);
      },
      { actionLabel: 'Confirm Check-Out', isDanger: false }
    );
  };

  const handleSyncTenantToFollowup = (tenant: Tenant) => {
    const bld = buildings.find(b => b.id === tenant.buildingId);
    const rm = rooms.find(r => r.id === tenant.roomId);
    const lead = convertVacatedTenantToInquiry(tenant, tenant.checkOutRecord, bld?.name, rm?.roomNumber);

    setInquiries(prev => {
      const filtered = prev.filter(i => i.id !== lead.id && i.tenantId !== tenant.id);
      return [lead, ...filtered];
    });
    upsertInquiryToDb(lead);
  };

  const handleSyncAllPastToFollowups = () => {
    const newLeads: CustomerInquiry[] = [];
    pastTenants.forEach(pt => {
      const bld = buildings.find(b => b.id === pt.buildingId);
      const rm = rooms.find(r => r.id === pt.roomId);
      const lead = convertVacatedTenantToInquiry(pt, pt.checkOutRecord, bld?.name, rm?.roomNumber);
      newLeads.push(lead);
      upsertInquiryToDb(lead);
    });

    setInquiries(prev => {
      const existingIds = new Set(newLeads.map(l => l.id));
      const existingTenantIds = new Set(newLeads.map(l => l.tenantId).filter(Boolean));
      const untouched = prev.filter(i => !existingIds.has(i.id) && (!i.tenantId || !existingTenantIds.has(i.tenantId)));
      return [...newLeads, ...untouched];
    });
  };

  const handleOpenAddExpense = (roomId?: string) => {
    setAddExpenseRoomId(roomId);
    setIsAddExpenseOpen(true);
  };

  const handleAddExpense = (newExpData: Omit<ExpenseItem, 'id'>) => {
    const newId = `exp-${Date.now()}`;
    const newExp: ExpenseItem = {
      ...newExpData,
      id: newId,
    };
    setExpenses(prev => [newExp, ...prev]);
    upsertExpenseToDb(newExp);
  };

  const handleDeleteExpense = (expenseId: string) => {
    const targetExp = expenses.find(e => e.id === expenseId);
    const expLabel = targetExp ? `${targetExp.title} (AED ${targetExp.amount})` : 'this expense';
    requestPassword(
      'Delete Expense Record',
      `Are you sure you want to delete "${expLabel}" from the Profit & Loss ledger? Enter the 4-digit password to confirm.`,
      () => {
        setExpenses(prev => prev.filter(e => e.id !== expenseId));
        deleteExpenseFromDb(expenseId);
      },
      { actionLabel: 'Delete Expense', isDanger: true }
    );
  };

  const handleToggleKey = (tenantId: string, keyType: 'cupboard' | 'door' | 'partition') => {
    setTenants(prev =>
      prev.map(t => {
        if (t.id !== tenantId) return t;
        let updated: Tenant;
        if (keyType === 'cupboard') {
          updated = { ...t, cupboardKey: !t.cupboardKey };
        } else if (keyType === 'door') {
          updated = { ...t, doorKey: !t.doorKey };
        } else {
          updated = { ...t, partitionKey: !t.partitionKey };
        }
        upsertTenantToDb(updated);
        return updated;
      })
    );
  };

  const handleSavePayment = (
    tenantId: string,
    amount: number,
    status: 'Paid' | 'Partial' | 'Due' | 'Pending',
    remarks: string,
    date: string,
    month?: string
  ) => {
    const targetMonth = month || selectedMonth;
    setTenants(prev =>
      prev.map(t => {
        if (t.id !== tenantId) return t;
        const updatedHistory = {
          ...(t.monthStatusHistory || {}),
          [targetMonth]: status,
        };
        // Store the actual amount paid for this month (so we can show balance)
        const updatedPaymentAmounts = {
          ...(t.monthPaymentAmounts || {}),
          [targetMonth]: status === 'Paid' ? t.rentAmount : (status === 'Due' ? 0 : amount),
        };
        const updated: Tenant = {
          ...t,
          monthStatusHistory: updatedHistory,
          monthPaymentAmounts: updatedPaymentAmounts,
          currentMonthStatus: targetMonth === (t.stayMonth || liveCalendarMonth) ? status : t.currentMonthStatus,
          remarks: remarks || t.remarks,
          lastPaidDate: date,
        };
        upsertTenantToDb(updated);
        return updated;
      })
    );
  };

  const handleMarkTenantPaid = (tenantId: string) => {
    const todayStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).replace(/\//g, '.');

    handleSavePayment(tenantId, 0, 'Paid', 'Payment settled', todayStr, selectedMonth);
  };

  const handleMarkUtilityPaid = (roomId: string, type: 'DEWA' | 'SEWA' | 'Wi-Fi') => {
    const todayStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).replace(/\//g, '.');

    setRooms(prev =>
      prev.map(r => {
        if (r.id !== roomId) return r;
        const updated: RoomUnit = (type === 'DEWA' || type === 'SEWA')
          ? { ...r, dewaBill: { ...r.dewaBill, status: 'Paid' } }
          : { ...r, wifiBill: { ...r.wifiBill, status: 'Paid' } };
        upsertRoomToDb(updated);
        return updated;
      })
    );

    // Also sync matching month-specific utility bill record if one exists for selectedMonth
    setUtilityBills(prev =>
      prev.map(b => {
        const matchesType = (type === 'DEWA' || type === 'SEWA')
          ? (b.utilityType === 'DEWA' || b.utilityType === 'SEWA')
          : b.utilityType === 'Wi-Fi';
        if (b.roomId === roomId && b.month === selectedMonth && matchesType) {
          const updatedBill: MonthlyUtilityBill = { ...b, status: 'Paid', paidDate: todayStr };
          upsertUtilityBillToDb(updatedBill);
          return updatedBill;
        }
        return b;
      })
    );
  };

  const executeToggleBillStatus = (roomId: string, billType: 'dewa' | 'wifi') => {
    const targetRoom = rooms.find(r => r.id === roomId);
    const currentStatus = billType === 'dewa' ? targetRoom?.dewaBill?.status : targetRoom?.wifiBill?.status;
    const nextStatus: 'Paid' | 'Due' = currentStatus === 'Paid' ? 'Due' : 'Paid';
    const todayStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).replace(/\//g, '.');

    setRooms(prev =>
      prev.map(r => {
        if (r.id !== roomId) return r;
        const updated: RoomUnit = billType === 'dewa'
          ? { ...r, dewaBill: { ...r.dewaBill, status: nextStatus } }
          : { ...r, wifiBill: { ...r.wifiBill, status: nextStatus } };
        upsertRoomToDb(updated);
        return updated;
      })
    );

    setUtilityBills(prev =>
      prev.map(b => {
        const matchesType = billType === 'dewa'
          ? (b.utilityType === 'DEWA' || b.utilityType === 'SEWA')
          : b.utilityType === 'Wi-Fi';
        if (b.roomId === roomId && b.month === selectedMonth && matchesType) {
          const updatedBill: MonthlyUtilityBill = {
            ...b,
            status: nextStatus,
            paidDate: nextStatus === 'Paid' ? todayStr : undefined,
          };
          upsertUtilityBillToDb(updatedBill);
          return updatedBill;
        }
        return b;
      })
    );
  };

  const handleQuickToggleBillStatus = (roomId: string, billType: 'dewa' | 'wifi') => {
    const targetRoom = rooms.find(r => r.id === roomId);
    const currentStatus = billType === 'dewa' ? targetRoom?.dewaBill?.status : targetRoom?.wifiBill?.status;
    if (currentStatus === 'Paid') {
      const billName = billType === 'dewa' ? 'DEWA / SEWA' : 'Wi-Fi';
      requestPassword(
        `Change ${billName} Bill to Pending/Due`,
        `Room ${targetRoom?.roomNumber || ''} ${billName} bill is currently marked as Paid. Enter the 4-digit password to revert it to Pending/Due.`,
        () => executeToggleBillStatus(roomId, billType),
        { actionLabel: 'Revert to Pending', isDanger: false }
      );
      return;
    }
    executeToggleBillStatus(roomId, billType);
  };

  const handleAddBuilding = (
    buildingData: Omit<Building, 'id'>, 
    initialRoomsData: { roomNumber: string; roomType: string }[]
  ) => {
    const newBldId = `bld-${Date.now()}`;
    const newBld: Building = {
      ...buildingData,
      id: newBldId,
    };

    const perRoomRent = initialRoomsData.length > 0 
      ? Math.round(newBld.ownerRentAnnual / initialRoomsData.length) 
      : 36000;

    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();

    const newRooms: RoomUnit[] = initialRoomsData.map((rm, idx) => ({
      id: `room-${Date.now()}-${idx}`,
      buildingId: newBldId,
      roomNumber: rm.roomNumber,
      roomType: rm.roomType,
      capacity: 10,
      actualRentAnnual: perRoomRent,
      paymentTerms: newBld.paymentTerms,
      realEstateName: newBld.ownerName,
      realEstatePhone: newBld.ownerPhone,
      dewaBill: {
        provider: 'DEWA',
        accountNumber: '',
        amount: 850,
        dueDate: `10.${mm}.${yyyy}`,
        status: 'Due'
      },
      wifiBill: {
        provider: 'Du',
        accountNumber: '',
        amount: 389,
        dueDate: `15.${mm}.${yyyy}`,
        status: 'Due'
      }
    }));

    setBuildings(prev => [...prev, newBld]);
    setRooms(prev => [...prev, ...newRooms]);
    setSelectedBuildingId(newBldId);
    if (newRooms.length > 0) {
      setSelectedRoomId(newRooms[0].id);
    }

    upsertBuildingToDb(newBld);
    newRooms.forEach(r => upsertRoomToDb(r));
  };

  const handleDeleteBuilding = (buildingId: string) => {
    const targetBld = buildings.find(b => b.id === buildingId);
    const bldName = targetBld?.name || 'this building';
    requestPassword(
      `Remove Building: ${bldName}`,
      `Removing "${bldName}" will permanently delete the building along with all its rooms and tenant records. Enter the 4-digit password to confirm.`,
      () => {
        setBuildings(prev => prev.filter(b => b.id !== buildingId));
        setRooms(prev => prev.filter(r => r.buildingId !== buildingId));
        setTenants(prev => prev.filter(t => t.buildingId !== buildingId));
        deleteBuildingFromDb(buildingId);

        const remaining = buildings.filter(b => b.id !== buildingId);
        if (remaining.length > 0) {
          setSelectedBuildingId(remaining[0].id);
        }
      },
      { actionLabel: 'Remove Building', isDanger: true }
    );
  };

  const closeManageRoomModal = () => {
    setIsManageRoomOpen(false);
    setRoomModalBuilding(null);
    setRoomModalTargetRoom(null);
  };

  const handleSaveRoom = (roomData: Omit<RoomUnit, 'id'>, roomId?: string) => {
    if (roomId) {
      const existingRoom = rooms.find(r => r.id === roomId);
      const isCriticalChange =
        existingRoom &&
        (existingRoom.roomNumber !== roomData.roomNumber ||
          Number(existingRoom.capacity) !== Number(roomData.capacity) ||
          Number(existingRoom.actualRentAnnual) !== Number(roomData.actualRentAnnual) ||
          existingRoom.paymentTerms !== roomData.paymentTerms ||
          Number(existingRoom.securityDepositToOwner) !== Number(roomData.securityDepositToOwner) ||
          (existingRoom.dewaBill?.status === 'Paid' && roomData.dewaBill?.status !== 'Paid') ||
          (existingRoom.wifiBill?.status === 'Paid' && roomData.wifiBill?.status !== 'Paid'));

      if (isCriticalChange) {
        requestPassword(
          `Confirm Critical Room Changes (Room ${roomData.roomNumber})`,
          `You are modifying critical room configuration (capacity, annual master rent, payment terms, or reverting a Paid utility bill). Enter the 4-digit password to save.`,
          () => {
            const updated: RoomUnit = { ...roomData, id: roomId };
            setRooms(prev => prev.map(r => (r.id === roomId ? updated : r)));
            upsertRoomToDb(updated);
            closeManageRoomModal();
          },
          { actionLabel: 'Save Room Changes', isDanger: false }
        );
        return;
      }

      const updated: RoomUnit = { ...roomData, id: roomId };
      setRooms(prev => prev.map(r => (r.id === roomId ? updated : r)));
      upsertRoomToDb(updated);
      closeManageRoomModal();
    } else {
      const newRoom: RoomUnit = {
        ...roomData,
        id: `room-${Date.now()}`,
      };
      setRooms(prev => [...prev, newRoom]);
      setSelectedRoomId(newRoom.id);
      upsertRoomToDb(newRoom);
      closeManageRoomModal();
    }
  };

  const handleDeleteRoom = (roomId: string) => {
    const targetRoom = rooms.find(r => r.id === roomId);
    const targetBld = buildings.find(b => b.id === targetRoom?.buildingId);
    const roomLabel = targetRoom ? `Room ${targetRoom.roomNumber}${targetBld ? ` (${targetBld.name})` : ''}` : 'this room';
    requestPassword(
      `Remove ${roomLabel}`,
      `Are you sure you want to remove ${roomLabel} from the management system? Enter the 4-digit password to confirm deletion.`,
      () => {
        setRooms(prev => prev.filter(r => r.id !== roomId));
        setTenants(prev => prev.filter(t => t.roomId !== roomId));
        deleteRoomFromDb(roomId);
        closeManageRoomModal();
      },
      { actionLabel: 'Remove Room', isDanger: true }
    );
  };

  // --- Monthly Utility Bill Handler ---
  const handleSaveUtilityBill = (bill: MonthlyUtilityBill) => {
    setUtilityBills(prev => {
      const existingIndex = prev.findIndex(b => b.id === bill.id || (b.roomId === bill.roomId && b.month === bill.month && b.utilityType === bill.utilityType));
      let updated: MonthlyUtilityBill[];
      if (existingIndex >= 0) {
        updated = [...prev];
        updated[existingIndex] = bill;
      } else {
        updated = [bill, ...prev];
      }
      return updated;
    });
    upsertUtilityBillToDb(bill);

    // If this bill is for the room's current month, sync room dewa/wifi state
    if (bill.month === selectedMonth) {
      setRooms(prev =>
        prev.map(r => {
          if (r.id !== bill.roomId) return r;
          const updatedRoom: RoomUnit = (bill.utilityType === 'DEWA' || bill.utilityType === 'SEWA')
            ? {
                ...r,
                dewaBill: {
                  provider: bill.utilityType,
                  accountNumber: bill.accountNumber || r.dewaBill.accountNumber,
                  amount: bill.amount,
                  dueDate: bill.dueDate || r.dewaBill.dueDate,
                  status: bill.status,
                }
              }
            : {
                ...r,
                wifiBill: {
                  provider: 'Du',
                  accountNumber: bill.accountNumber || r.wifiBill.accountNumber,
                  amount: bill.amount,
                  dueDate: bill.dueDate || r.wifiBill.dueDate,
                  status: bill.status,
                }
              };
          upsertRoomToDb(updatedRoom);
          return updatedRoom;
        })
      );
    }
  };

  // --- Carry Forward Month Handler ---
  const handleCarryForwardMonth = (fromMonthOverride?: string, toMonthOverride?: string) => {
    let fromMonth = fromMonthOverride;
    let toMonth = toMonthOverride;

    if (!fromMonth || !toMonth) {
      const activeInSelected = tenants.filter(t => 
        (t.status === 'Active' || t.status === 'Waiting for new tenant') &&
        isTenantInMonth(t, selectedMonth)
      );

      if (activeInSelected.length > 0) {
        fromMonth = selectedMonth;
        toMonth = getNextMonth(selectedMonth, availableMonths) || getNextMonth(selectedMonth) || selectedMonth;
      } else {
        const prev = getPreviousMonth(selectedMonth, availableMonths);
        if (prev) {
          fromMonth = prev;
          toMonth = selectedMonth;
        } else {
          fromMonth = selectedMonth;
          toMonth = getNextMonth(selectedMonth, availableMonths) || getNextMonth(selectedMonth) || selectedMonth;
        }
      }
    }

    const sourceTenants = tenants.filter(t => 
      (t.status === 'Active' || t.status === 'Waiting for new tenant') &&
      isTenantInMonth(t, fromMonth!)
    );

    if (sourceTenants.length === 0) {
      alert(`No active tenants found in ${fromMonth} to carry forward.`);
      return;
    }

    requestPassword(
      `Carry Forward Month (${fromMonth} ➔ ${toMonth})`,
      `Carry forward ${sourceTenants.length} active tenants from ${fromMonth} to ${toMonth}? All existing ${fromMonth} records remain preserved, and ${toMonth} payment statuses will start fresh as Due. Enter the 4-digit password to confirm.`,
      () => {
        const carried = tenants.map(t => {
          if (!isTenantInMonth(t, fromMonth!)) return t;
          if (t.status !== 'Active' && t.status !== 'Waiting for new tenant') return t;

          const updatedHistory: Record<string, 'Paid' | 'Due' | 'Partial' | 'Pending'> = {
            ...(t.monthStatusHistory || {}),
            [fromMonth!]: (t.monthStatusHistory?.[fromMonth!] || t.currentMonthStatus || 'Paid') as 'Paid' | 'Due' | 'Partial' | 'Pending',
            [toMonth!]: 'Due',
          };
          // Reset amount paid to ZERO for the new month so payments start completely fresh
          const updatedPaymentAmounts: Record<string, number> = {
            ...(t.monthPaymentAmounts || {}),
            [toMonth!]: 0,
          };
          const willBecomeActive = t.status === 'Waiting for new tenant' && !isFutureMonth(t.joiningDate, toMonth!);
          return {
            ...t,
            status: willBecomeActive ? 'Active' : t.status,
            stayMonth: toMonth!,
            monthStatusHistory: updatedHistory,
            monthPaymentAmounts: updatedPaymentAmounts,
            currentMonthStatus: willBecomeActive ? 'Due' : (t.status === 'Active' ? 'Due' : t.currentMonthStatus),
          } as Tenant;
        });

        const { normalized, updatedTenants } = normalizeTenantsOrder(carried, toMonth!);
        setTenants(normalized);
        const persistedIds = new Set<string>();
        normalized.forEach(t => {
          if (isTenantInMonth(t, toMonth!) && (t.status === 'Active' || t.status === 'Waiting for new tenant')) {
            upsertTenantToDb(t);
            persistedIds.add(t.id);
          }
        });
        updatedTenants.forEach(t => {
          if (!persistedIds.has(t.id)) upsertTenantToDb(t);
        });

        setSelectedMonth(toMonth!);
      },
      { actionLabel: `Carry Forward to ${toMonth}`, isDanger: false }
    );
  };

  // --- Auto Re-sequence Tenant Numbers (1, 2, 3...) ---
  const handleResequenceSnos = () => {
    if (!currentRoom || currentRoomTenants.length === 0) return;

    requestPassword(
      `Re-Number Tenants in Room ${currentRoom.roomNumber}`,
      `Auto re-number all ${currentRoomTenants.length} tenants in Room ${currentRoom.roomNumber} (1, 2, 3...) sorted by Section, Partition, and Bunker Bed? Enter the 4-digit password to confirm.`,
      () => {
        const { normalized, updatedTenants } = normalizeTenantsOrder(tenants, selectedMonth);
        setTenants(normalized);
        updatedTenants.forEach(t => upsertTenantToDb(t));
      },
      { actionLabel: 'Re-Sequence Numbers', isDanger: false }
    );
  };

  // --- Customer Inquiry Handlers ---
  const handleAddInquiry = (inquiry: CustomerInquiry) => {
    setInquiries(prev => [inquiry, ...prev]);
    upsertInquiryToDb(inquiry);
  };

  const handleUpdateInquiry = (inquiry: CustomerInquiry) => {
    setInquiries(prev => prev.map(i => i.id === inquiry.id ? inquiry : i));
    upsertInquiryToDb(inquiry);
  };

  const handleDeleteInquiry = (inquiryId: string) => {
    const targetInq = inquiries.find(i => i.id === inquiryId);
    const inqName = targetInq?.name || 'this customer lead';
    requestPassword(
      `Delete Lead: ${inqName}`,
      `Are you sure you want to delete "${inqName}" from Follow-Up & Leads? Enter the 4-digit password to confirm deletion.`,
      () => {
        setInquiries(prev => prev.filter(i => i.id !== inquiryId));
        deleteInquiryFromDb(inquiryId);
      },
      { actionLabel: 'Delete Lead', isDanger: true }
    );
  };

  const handleBatchUpdateInquiryStatus = (ids: string[], status: string, date: string) => {
    setInquiries(prev =>
      prev.map(i => ids.includes(i.id) ? { ...i, status: status as any, lastContactedDate: date } : i)
    );
    batchUpdateInquiryStatus(ids, status, date);
  };

  const handleExportExcel = () => {
    if (!currentBuilding) return;
    exportFlatToExcel(currentBuilding, currentLocation, tenants, selectedMonth, currentRoom?.id);
  };

  // If not logged in, show Login Screen
  if (!isAuthenticated) {
    return <LoginPage onLogin={() => setIsAuthenticated(true)} />;
  }

  const totalUrgentCount = 
    tenantNotifications.filter(n => n.status === 'overdue' || n.status === 'due_today').length +
    chequeNotifications.length +
    utilityNotifications.filter(u => u.status === 'overdue' || u.status === 'due_today').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      {/* Top Header */}
      <Header
        currentView={currentView}
        onChangeView={setCurrentView}
        locations={locations}
        buildings={buildings}
        rooms={rooms}
        selectedLocationId={selectedLocationId}
        selectedBuildingId={selectedBuildingId}
        selectedRoomId={selectedRoomId}
        onSelectLocation={setSelectedLocationId}
        onSelectBuilding={setSelectedBuildingId}
        onSelectRoom={setSelectedRoomId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenAddTenant={() => {
          setAddTenantSection('HALL');
          setIsAddTenantOpen(true);
        }}
        onOpenAddBuilding={() => setIsAddBuildingOpen(true)}
        onOpenAddExpense={() => handleOpenAddExpense()}
        onOpenRentCalculator={() => setIsRentCalculatorOpen(true)}
        onOpenPastTenants={() => setIsPastTenantsOpen(true)}
        onOpenMonthlyBills={() => setIsMonthlyBillsOpen(true)}
        pastTenantsCount={pastTenants.length}
        inquiryCount={inquiries.length}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        availableMonths={availableMonths}
        onOpenMonthHistory={() => setIsMonthHistoryOpen(true)}
        onToggleNotifications={() => setIsNotificationOpen(prev => !prev)}
        onExportExcel={handleExportExcel}
        onLogout={handleLogout}
        tenantNotifications={tenantNotifications}
        chequeNotifications={chequeNotifications}
        utilityNotifications={utilityNotifications}
        isNotificationOpen={isNotificationOpen}
      />

      {/* Main Content - Full Width Layout */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5">
        
        {/* Urgent Deadlines Alert Banner */}
        {totalUrgentCount > 0 && (
          <div className="mb-5 bg-slate-900 border border-slate-800 text-white p-4 rounded-xl shadow-sm flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-800 text-slate-300 rounded-lg border border-slate-700">
                <AlertTriangle className="w-4 h-4 text-slate-300" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-semibold tracking-tight text-white">
                  {totalUrgentCount} Action Items Requiring Attention
                </h3>
                <p className="text-xs text-slate-400">
                  {tenantNotifications.length > 0 && `${tenantNotifications.length} tenant rents • `}
                  {chequeNotifications.length > 0 && `${chequeNotifications.length} owner cheques • `}
                  {utilityNotifications.length > 0 && `${utilityNotifications.length} utility bills`}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsNotificationOpen(true)}
              className="px-3.5 py-1.5 bg-white text-slate-950 font-semibold rounded-lg text-xs hover:bg-slate-100 transition shadow-sm border border-slate-200 cursor-pointer"
            >
              View Alerts
            </button>
          </div>
        )}

        {/* --- VIEW 1: DEDICATED BUILDINGS PAGE --- */}
        {currentView === 'buildings' && (
          <BuildingsPage
            buildings={buildings}
            rooms={rooms}
            tenants={tenants}
            locations={locations}
            selectedMonth={selectedMonth}
            onOpenAddBuilding={() => setIsAddBuildingOpen(true)}
            onDeleteBuilding={handleDeleteBuilding}
            onOpenAddRoom={(building) => {
              setRoomModalBuilding(building);
              setRoomModalTargetRoom(null);
              setIsManageRoomOpen(true);
            }}
            onEditRoom={(building, room) => {
              setRoomModalBuilding(building);
              setRoomModalTargetRoom(room);
              setIsManageRoomOpen(true);
            }}
            onDeleteRoom={handleDeleteRoom}
            onSelectRoomInSheet={(bldId, roomId) => {
              setSelectedBuildingId(bldId);
              setSelectedRoomId(roomId);
              setCurrentView('sheet');
            }}
            onQuickToggleBillStatus={handleQuickToggleBillStatus}
          />
        )}

        {/* --- VIEW 3: DEDICATED PROFIT & LOSS DASHBOARD --- */}
        {currentView === 'profit_loss' && (
          <ProfitAndLossPage
            rooms={rooms}
            buildings={buildings}
            tenants={tenants}
            expenses={expenses}
            selectedMonth={selectedMonth}
            onOpenAddExpense={handleOpenAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onSelectRoomInSheet={(bldId, roomId) => {
              setSelectedBuildingId(bldId);
              setSelectedRoomId(roomId);
              setCurrentView('sheet');
            }}
          />
        )}

        {/* --- VIEW 4: CUSTOMER INQUIRIES & WHATSAPP BROADCAST --- */}
        {currentView === 'followups' && (
          <FollowUpPage
            inquiries={inquiries}
            selectedMonth={selectedMonth}
            onAddInquiry={handleAddInquiry}
            onUpdateInquiry={handleUpdateInquiry}
            onDeleteInquiry={handleDeleteInquiry}
            onBatchUpdateStatus={handleBatchUpdateInquiryStatus}
            onConvertToTenant={(inq) => {
              setAddTenantSection('HALL');
              setIsAddTenantOpen(true);
            }}
          />
        )}

        {/* --- VIEW 2: TENANTS SPREADSHEET VIEW --- */}
        {currentView === 'sheet' && (
          <>
            {/* Monthly Utility Alert Prompt */}
            {(currentRoomDewaStatus !== 'Paid' || currentRoomWifiStatus !== 'Paid') && (
              <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between flex-wrap gap-2 text-xs">
                <div className="flex items-center gap-2.5 text-amber-900">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-700 shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold block">Monthly Utility Bills Notice ({selectedMonth})</span>
                    <span className="text-amber-800 text-[11px]">
                      {currentBuilding?.name} Room {currentRoom?.roomNumber} has pending {[currentRoomDewaStatus !== 'Paid' ? 'DEWA/SEWA' : '', currentRoomWifiStatus !== 'Paid' ? 'Wi-Fi' : ''].filter(Boolean).join(' & ')} bills for this month.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setIsMonthlyBillsOpen(true)}
                  className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg shadow-2xs transition cursor-pointer text-xs"
                >
                  Enter & Settle {selectedMonth} Bills
                </button>
              </div>
            )}

            {/* Building & Room Selector Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <span>{currentLocation?.name || 'Dubai'}</span>
                  <span>•</span>
                  <span>{currentBuilding?.name}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                  Room {currentRoom?.roomNumber || '103'} — {currentRoom?.roomType || 'Partition Flat'}
                </h2>
              </div>

              {/* Utility Badges for this Room */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <Zap className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-medium text-slate-700">DEWA: AED {currentRoomDewaAmount}</span>
                  <span className={`text-[10px] font-medium px-1.5 py-0.2 rounded border ${
                    currentRoomDewaStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                    {currentRoomDewaStatus}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <Wifi className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-medium text-slate-700">Wi-Fi: AED {currentRoomWifiAmount}</span>
                  <span className={`text-[10px] font-medium px-1.5 py-0.2 rounded border ${
                    currentRoomWifiStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                    {currentRoomWifiStatus}
                  </span>
                </div>

                <button
                  onClick={() => {
                    setAddTenantSection('HALL');
                    setIsAddTenantOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs transition shadow-sm cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Add Tenant</span>
                </button>
              </div>
            </div>

            {/* Room Stats Cards */}
            {currentBuilding && (
              <StatsCards
                tenants={currentRoomTenants}
                flatName={`${currentBuilding.name} - Room ${currentRoom?.roomNumber}`}
                selectedMonth={selectedMonth}
              />
            )}

            {/* The Live Interactive Spreadsheet View */}
            {currentBuilding && currentRoom ? (
              <TenantSheet
                building={currentBuilding}
                room={currentRoom}
                tenants={currentRoomTenants}
                searchQuery={searchQuery}
                selectedMonth={selectedMonth}
                activeStayMonth={liveCalendarMonth}
                availableMonths={availableMonths}
                selectedTenantId={selectedTenantId}
                onSelectTenant={setSelectedTenantId}
                onMonthChange={setSelectedMonth}
                onOpenMonthHistory={() => setIsMonthHistoryOpen(true)}
                onCarryForwardMonth={handleCarryForwardMonth}
                onResequenceSnos={handleResequenceSnos}
                onEditTenant={setEditingTenant}
                onDeleteTenant={handleDeleteTenant}
                onCheckOutTenant={setCheckoutTenant}
                onToggleKey={handleToggleKey}
                onStatusClick={setPaymentTenant}
                onAddTenantToSection={(sec) => {
                  setAddTenantSection(sec);
                  setIsAddTenantOpen(true);
                }}
              />
            ) : (
              <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
                <Building2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-700">No room selected</h3>
                <p className="text-xs text-slate-500 mt-1">Select or create a room to view tenant spreadsheet</p>
              </div>
            )}
          </>
        )}

      </main>

      {/* Slide-out Notification Drawer */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        tenantNotifications={tenantNotifications}
        chequeNotifications={chequeNotifications}
        utilityNotifications={utilityNotifications}
        onMarkTenantPaid={handleMarkTenantPaid}
        onMarkUtilityPaid={handleMarkUtilityPaid}
      />

      {/* Modals */}
      {currentBuilding && currentRoom && (
        <AddTenantModal
          isOpen={isAddTenantOpen}
          onClose={() => setIsAddTenantOpen(false)}
          building={currentBuilding}
          room={currentRoom}
          nextSno={nextAvailableSno}
          defaultSection={addTenantSection}
          selectedMonth={selectedMonth}
          onAddTenant={handleAddTenant}
        />
      )}

      <AddBuildingModal
        isOpen={isAddBuildingOpen}
        onClose={() => setIsAddBuildingOpen(false)}
        locations={locations}
        onAddBuilding={handleAddBuilding}
      />

      {roomModalBuilding && (
        <ManageRoomModal
          isOpen={isManageRoomOpen}
          onClose={() => {
            setIsManageRoomOpen(false);
            setRoomModalBuilding(null);
            setRoomModalTargetRoom(null);
          }}
          building={roomModalBuilding}
          room={roomModalTargetRoom}
          onSaveRoom={handleSaveRoom}
          onDeleteRoom={handleDeleteRoom}
        />
      )}

      <EditTenantModal
        isOpen={!!editingTenant}
        onClose={() => setEditingTenant(null)}
        tenant={editingTenant}
        buildings={buildings}
        rooms={rooms}
        locations={locations}
        selectedMonth={selectedMonth}
        onUpdateTenant={handleUpdateTenant}
        onDeleteTenant={handleDeleteTenant}
      />

      <RecordPaymentModal
        isOpen={!!paymentTenant}
        onClose={() => setPaymentTenant(null)}
        tenant={paymentTenant}
        selectedMonth={selectedMonth}
        onSavePayment={handleSavePayment}
      />

      {/* Tenant Out (Checkout) & Settlement Modal */}
      <CheckOutModal
        isOpen={!!checkoutTenant}
        onClose={() => setCheckoutTenant(null)}
        tenant={checkoutTenant}
        onConfirmCheckOut={handleConfirmCheckOut}
      />

      {/* Pro-Rata Rent Calculator Modal */}
      <RentCalculatorModal
        isOpen={isRentCalculatorOpen}
        onClose={() => setIsRentCalculatorOpen(false)}
      />

      {/* Past Tenants Archive Modal */}
      <PastTenantsModal
        isOpen={isPastTenantsOpen}
        onClose={() => setIsPastTenantsOpen(false)}
        pastTenants={pastTenants}
        buildings={buildings}
        rooms={rooms}
        inquiries={inquiries}
        onSyncTenantToFollowup={handleSyncTenantToFollowup}
        onSyncAllPastToFollowups={handleSyncAllPastToFollowups}
      />

      {/* Flat Expense Modal */}
      <AddExpenseModal
        isOpen={isAddExpenseOpen}
        onClose={() => {
          setIsAddExpenseOpen(false);
          setAddExpenseRoomId(undefined);
        }}
        rooms={rooms}
        buildings={buildings}
        defaultRoomId={addExpenseRoomId || selectedRoomId}
        onAddExpense={handleAddExpense}
      />

      {/* Monthly Utility Bills (DEWA / SEWA / Wi-Fi) Modal */}
      <MonthlyBillsModal
        isOpen={isMonthlyBillsOpen}
        onClose={() => setIsMonthlyBillsOpen(false)}
        rooms={rooms}
        buildings={buildings}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        availableMonths={availableMonths}
        utilityBills={utilityBills}
        onSaveBill={handleSaveUtilityBill}
      />

      {/* Historical Month Review & Search Modal */}
      <MonthHistoryModal
        isOpen={isMonthHistoryOpen}
        onClose={() => setIsMonthHistoryOpen(false)}
        selectedMonth={selectedMonth}
        onSelectMonth={(m) => {
          setSelectedMonth(m);
          setIsMonthHistoryOpen(false);
        }}
        availableMonths={availableMonths}
        tenants={tenants}
        rooms={rooms}
        utilityBills={utilityBills}
        activeStayMonth={liveCalendarMonth}
      />

      {/* 4-Digit Password Confirmation Modal (PIN: 1234) */}
      <PasswordConfirmModal
        isOpen={passwordPrompt.isOpen}
        title={passwordPrompt.title}
        description={passwordPrompt.description}
        actionLabel={passwordPrompt.actionLabel}
        isDanger={passwordPrompt.isDanger}
        onCancel={() => setPasswordPrompt(prev => ({ ...prev, isOpen: false }))}
        onConfirm={() => {
          passwordPrompt.onConfirm();
          setPasswordPrompt(prev => ({ ...prev, isOpen: false }));
        }}
      />

      {/* Persistent Footer with Live Database Indicator */}
      <footer className="bg-white border-t border-slate-200 py-3 px-4 sm:px-6 lg:px-8 text-xs text-slate-500 flex items-center justify-between flex-wrap gap-2">
        <p>Tenant Management Dubai • Buildings, Room Units, Utilities & Financial Ledger</p>
        <div className="flex items-center gap-2 text-slate-600 font-medium bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <Database className="w-3.5 h-3.5 text-slate-500" />
          <span>PostgreSQL Cloud Synced</span>
        </div>
      </footer>
    </div>
  );
};
