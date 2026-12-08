import React, { useState, useEffect } from 'react';
import { X, UserPlus, Calendar, Phone, MapPin, Coins, Key, ShieldCheck, Bed, Layers, Calculator, Hash } from 'lucide-react';
import { Tenant, Building, RoomUnit, SpaceType, BedType } from '../types/crm';
import { calculateProRataRent } from '../utils/rentCalculator';
import { isFutureDate, normalizePhoneForStorage, getLiveCalendarMonth } from '../utils/dateUtils';

interface AddTenantModalProps {
  isOpen: boolean;
  onClose: () => void;
  building: Building;
  room: RoomUnit;
  nextSno: number;
  defaultSection?: string;
  selectedMonth?: string;
  onAddTenant: (newTenant: Omit<Tenant, 'id'>) => void;
}

export const AddTenantModal: React.FC<AddTenantModalProps> = ({
  isOpen,
  onClose,
  building,
  room,
  nextSno,
  defaultSection = 'HALL',
  selectedMonth,
  onAddTenant,
}) => {
  // Format today's date in DD.MM.YYYY
  const today = new Date();
  const todayFormatted = today.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).replace(/\//g, '.');

  const initialIsFuture = isFutureDate(todayFormatted);
  const [sno, setSno] = useState(nextSno.toString());
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [phone, setPhone] = useState('');
  const [deposit, setDeposit] = useState('200');
  const [rentAmount, setRentAmount] = useState('800');
  const [initialPaid, setInitialPaid] = useState<boolean>(true);
  const [joiningDate, setJoiningDate] = useState(todayFormatted);
  const [status, setStatus] = useState<Tenant['status']>(initialIsFuture ? 'Waiting for new tenant' : 'Active');
  const [section, setSection] = useState(defaultSection);
  const [partition, setPartition] = useState('p1');
  const [spaceType, setSpaceType] = useState<SpaceType>('Partition');
  const [bedType, setBedType] = useState<BedType>('Lower Bed');

  const [cupboardKey, setCupboardKey] = useState(!initialIsFuture);
  const [doorKey, setDoorKey] = useState(!initialIsFuture);
  const [partitionKey, setPartitionKey] = useState(!initialIsFuture);
  const [remarks, setRemarks] = useState('');

  // Reset form cleanly whenever the modal opens so previous tenant input never leaks in
  useEffect(() => {
    if (isOpen) {
      const freshToday = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).replace(/\//g, '.');
      const freshIsFuture = isFutureDate(freshToday);
      setSno(nextSno.toString());
      setName('');
      setPlace('');
      setPhone('');
      setDeposit('200');
      setRentAmount('800');
      setInitialPaid(true);
      setJoiningDate(freshToday);
      setStatus(freshIsFuture ? 'Waiting for new tenant' : 'Active');
      setSection(defaultSection || 'HALL');
      setPartition('p1');
      setSpaceType('Partition');
      setBedType('Lower Bed');
      setCupboardKey(!freshIsFuture);
      setDoorKey(!freshIsFuture);
      setPartitionKey(!freshIsFuture);
      setRemarks('');
    }
  }, [isOpen, nextSno, defaultSection]);

  const handleStatusChange = (newStatus: Tenant['status']) => {
    setStatus(newStatus);
    if (newStatus === 'Waiting for new tenant') {
      setCupboardKey(false);
      setDoorKey(false);
      setPartitionKey(false);
    }
  };

  const handleJoiningDateChange = (val: string) => {
    setJoiningDate(val);
    if (isFutureDate(val)) {
      setStatus('Waiting for new tenant');
      setCupboardKey(false);
      setDoorKey(false);
      setPartitionKey(false);
    }
  };

  if (!isOpen) return null;

  // Real-time pro-rata calculation for mid-month arrivals
  const proRataResult = calculateProRataRent(Number(rentAmount) || 0, joiningDate);
  const isMidMonth = proRataResult && proRataResult.daysRemainingInMonth < 28 && proRataResult.daysRemainingInMonth > 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const targetMonth = selectedMonth || getLiveCalendarMonth();
    const numRent = Math.max(0, Number(rentAmount) || 0);
    const numDeposit = Math.max(0, Number(deposit) || 0);
    const initialStatus = initialPaid ? 'Paid' : 'Due';

    onAddTenant({
      sno: parseInt(sno, 10) || nextSno,
      buildingId: building.id,
      roomId: room.id,
      flatId: building.id,
      name: name.trim(),
      place: place.trim(),
      phone: normalizePhoneForStorage(phone),
      deposit: numDeposit,
      depositNote: '',
      joiningDate: joiningDate.trim(),
      status: status,
      section: (section || 'HALL').trim() || 'HALL',
      partition: partition.trim().toLowerCase(),
      spaceType,
      bedType,
      rentAmount: numRent,
      cupboardKey,
      doorKey,
      partitionKey: spaceType === 'Partition' ? partitionKey : false,
      currentMonthStatus: initialStatus,
      stayMonth: targetMonth,
      monthStatusHistory: {
        [targetMonth]: initialStatus,
      },
      monthPaymentAmounts: {
        [targetMonth]: initialPaid ? numRent : 0,
      },
      remarks: remarks.trim(),
      lastPaidDate: initialPaid ? joiningDate.trim() : ''
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg">
              <UserPlus className="w-5 h-5 text-slate-300" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Tenant Check-In</h3>
              <p className="text-xs text-slate-400">{building.name} • Room {room.roomNumber} • Assigned Sno: #{sno}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form id="add-tenant-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          
          {/* Serial Number, Tenant Name & Place */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Serial # (Sno)
              </label>
              <input
                type="number"
                value={sno}
                onChange={(e) => setSno(e.target.value)}
                placeholder="1"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-extrabold text-slate-900 bg-slate-50"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tenant Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sunanda, Anita"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400 font-medium"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Place / Origin
              </label>
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="e.g. Malayali"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
          </div>

          {/* Contact Number & Move-in Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phone / WhatsApp Number
              </label>
              <div className="flex rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-slate-900">
                <span className="inline-flex items-center px-2.5 bg-slate-100 text-slate-700 text-xs font-semibold border-r border-slate-200 select-none">
                  🇦🇪 +971
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="50 123 4567 or 050..."
                  className="w-full text-sm px-3 py-2 text-slate-900 focus:outline-none font-mono"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Accepts 050..., 50..., or international number</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Joining Date (DD.MM.YYYY)
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={joiningDate}
                  onChange={(e) => handleJoiningDateChange(e.target.value)}
                  placeholder="01.09.2026"
                  className="w-full text-sm pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 font-mono"
                />
              </div>
            </div>
          </div>

          {/* SPACE TYPE & BED TYPE SELECTION */}
          <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/80 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
              <Bed className="w-4 h-4 text-amber-600" />
              Space & Bed Type Configuration
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Space Category</label>
                <select
                  value={spaceType}
                  onChange={(e) => {
                    const st = e.target.value as SpaceType;
                    setSpaceType(st);
                    if (st === 'Partition') setBedType('Lower Bed');
                    else if (st === 'Without Partition') setBedType('Lower Bed');
                  }}
                  className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  <option value="Partition">Partition (Cabin)</option>
                  <option value="Without Partition">Without Partition (Open)</option>
                  <option value="Bed Space">Bed Space</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bed Choice</label>
                <div className="grid grid-cols-2 gap-1 mb-1.5">
                  <button
                    type="button"
                    onClick={() => setBedType('Lower Bed')}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border flex items-center justify-center gap-1 transition cursor-pointer ${
                      bedType === 'Lower Bed'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>⬇️</span> Lower
                  </button>
                  <button
                    type="button"
                    onClick={() => setBedType('Upper Bed')}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border flex items-center justify-center gap-1 transition cursor-pointer ${
                      bedType === 'Upper Bed'
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>⬆️</span> Upper
                  </button>
                </div>
                <select
                  value={bedType}
                  onChange={(e) => setBedType(e.target.value as BedType)}
                  className="w-full text-xs font-semibold px-3 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  <option value="Lower Bed">Lower Bed</option>
                  <option value="Upper Bed">Upper Bed</option>
                  <option value="Single Bed">Single Bed</option>
                  <option value="Private Partition">Private Partition</option>
                </select>
              </div>
            </div>

            <div className="pt-1 border-t border-amber-200/60 space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Room Number / Section</label>
                  <span className="text-[10px] text-amber-800 font-bold">1-click to select</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap mb-2">
                  {[
                    { label: 'Room 1', value: 'Room Number 1' },
                    { label: 'Room 2', value: 'Room Number 2' },
                    { label: 'Room 3', value: 'Room Number 3' },
                    { label: 'HALL', value: 'HALL' },
                    { label: 'ROOM', value: 'ROOM' },
                    { label: 'MASTER ROOM', value: 'MASTER ROOM' },
                    { label: 'BALCONY', value: 'BALCONY' },
                  ].map(opt => {
                    const cur = (section || '').trim().toLowerCase();
                    const active = cur === opt.value.toLowerCase() || cur === opt.label.toLowerCase() ||
                      (opt.label === 'Room 1' && (cur === 'room 1' || cur === 'room number 1')) ||
                      (opt.label === 'Room 2' && (cur === 'room 2' || cur === 'room number 2')) ||
                      (opt.label === 'Room 3' && (cur === 'room 3' || cur === 'room number 3'));
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSection(opt.value)}
                        className={`text-xs font-bold px-2 py-1 rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {active && <span className="text-[10px]">✓</span>}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section Dropdown</label>
                  <select
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    <option value="Room Number 1">Room Number 1 (Room 1)</option>
                    <option value="Room Number 2">Room Number 2 (Room 2)</option>
                    <option value="Room Number 3">Room Number 3 (Room 3)</option>
                    <option value="HALL">HALL</option>
                    <option value="ROOM">ROOM</option>
                    <option value="MASTER ROOM">MASTER ROOM</option>
                    <option value="BALCONY">BALCONY</option>
                    {!['Room Number 1', 'Room Number 2', 'Room Number 3', 'HALL', 'ROOM', 'MASTER ROOM', 'BALCONY'].includes(section) && (
                      <option value={section}>{section}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Partition / Bed Code</label>
                  <input
                    type="text"
                    value={partition}
                    onChange={(e) => setPartition(e.target.value)}
                    placeholder="e.g. Bed 1, P1..."
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400 uppercase font-bold text-slate-900 mb-1.5"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {spaceType === 'Bed Space' || (partition || '').toLowerCase().startsWith('bed')
                      ? ['Bed 1', 'Bed 2', 'Bed 3', 'Bed 4', 'Bed 5', 'Bed 6', 'Bed 7', 'Bed 8', 'Bed 9', 'Bed 10', 'Bed 11', 'Bed 12'].map(bCode => (
                          <button
                            key={bCode}
                            type="button"
                            onClick={() => setPartition(bCode)}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition cursor-pointer ${
                              (partition || '').toUpperCase() === bCode.toUpperCase()
                                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {bCode}
                          </button>
                        ))
                      : ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'].map(pCode => (
                          <button
                            key={pCode}
                            type="button"
                            onClick={() => setPartition(pCode)}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition cursor-pointer ${
                              (partition || '').toUpperCase() === pCode
                                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {pCode}
                          </button>
                        ))
                    }
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Rent & Advance Deposit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Monthly Rent (AED) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={rentAmount}
                onChange={(e) => setRentAmount(e.target.value)}
                placeholder="800"
                className="w-full text-sm px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Deposit (AED)
                </label>
                <div className="flex items-center gap-1">
                  {['0', '100', '150', '200'].map(dVal => (
                    <button
                      key={dVal}
                      type="button"
                      onClick={() => setDeposit(dVal)}
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded border transition cursor-pointer ${
                        deposit === dVal
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {dVal}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min="0"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                placeholder="200"
                className="w-full text-sm px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-semibold text-slate-900"
              />
            </div>
          </div>

          {/* Check-In Rent Payment Status */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Rent Payment upon Check-In
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInitialPaid(true)}
                className={`py-2 px-3 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  initialPaid
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>✓</span> Rent Paid (AED {rentAmount || 0})
              </button>
              <button
                type="button"
                onClick={() => setInitialPaid(false)}
                className={`py-2 px-3 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  !initialPaid
                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>⏳</span> Rent Due / Pending
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {initialPaid 
                ? '✓ Customer paid their rent upon arrival — will show Paid in green.' 
                : '⏳ Rent is still pending — will show Due.'}
            </p>
          </div>

          {/* MID-MONTH PRO-RATA RENT CALLOUT */}
          {isMidMonth && proRataResult && (
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold text-slate-900 flex items-center gap-1">
                  <Calculator className="w-3.5 h-3.5 text-slate-600" />
                  Mid-Month Arrival Pro-Rata:
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {proRataResult.daysRemainingInMonth} days remaining in month = <strong>AED {proRataResult.proRataAmount}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRentAmount(proRataResult.proRataAmount.toString())}
                className="px-2.5 py-1 bg-slate-900 text-white rounded-md font-medium text-[11px] hover:bg-slate-800 transition shrink-0"
              >
                Apply AED {proRataResult.proRataAmount}
              </button>
            </div>
          )}

          {/* Key Handover Checkboxes */}
          <div className="space-y-1">
            <div className="flex items-center gap-6 py-2 px-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Key className="w-4 h-4 text-slate-500" /> Keys Given:
              </span>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cupboardKey}
                  onChange={(e) => setCupboardKey(e.target.checked)}
                  className="rounded text-slate-900 focus:ring-slate-400 w-4 h-4"
                />
                Cupboard Key (Cu/k)
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doorKey}
                  onChange={(e) => setDoorKey(e.target.checked)}
                  className="rounded text-slate-900 focus:ring-slate-400 w-4 h-4"
                />
                Door Key (D/k)
              </label>
              {spaceType === 'Partition' && (
                <label className="flex items-center gap-2 text-xs font-semibold text-purple-900 cursor-pointer bg-purple-100/70 px-2 py-0.5 rounded-md border border-purple-200">
                  <input
                    type="checkbox"
                    checked={partitionKey}
                    onChange={(e) => setPartitionKey(e.target.checked)}
                    className="rounded text-purple-900 focus:ring-purple-400 w-4 h-4"
                  />
                  Partition Key (P/k)
                </label>
              )}
            </div>
            {status === 'Waiting for new tenant' && (
              <p className="text-[11px] text-amber-700 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200/70 font-medium">
                ℹ️ Keys unticked automatically (Waiting for new tenant).
              </p>
            )}
          </div>

          {/* Occupancy Status & Remarks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Occupancy Status
              </label>
              <select
                value={status}
                onChange={(e) => handleStatusChange(e.target.value as any)}
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400 font-semibold bg-white text-slate-900"
              >
                <option value="Active">Active</option>
                <option value="Waiting for new tenant">Waiting for new tenant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Remarks & Notes
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Lower bed booked, advance paid in cash"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
          </div>
        </form>

        {/* Sticky Footer Buttons */}
        <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-tenant-form"
            className="px-5 py-2.5 sm:py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Complete Check-In</span>
          </button>
        </div>

      </div>
    </div>
  );
};
