import React, { useState, useEffect } from 'react';
import { X, Zap, Wifi, DoorOpen, Calendar, Trash2, CheckCircle2, Users, Building2, Coins, FileText } from 'lucide-react';
import { RoomUnit, Building, PaymentTermsType } from '../types/crm';

interface ManageRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  building: Building;
  room: RoomUnit | null; // null if adding new room
  onSaveRoom: (roomData: Omit<RoomUnit, 'id'>, roomId?: string) => void;
  onDeleteRoom?: (roomId: string) => void;
}

export const ManageRoomModal: React.FC<ManageRoomModalProps> = ({
  isOpen,
  onClose,
  building,
  room,
  onSaveRoom,
  onDeleteRoom,
}) => {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  const [roomNumber, setRoomNumber] = useState(room ? room.roomNumber : '');
  const [roomType, setRoomType] = useState(room ? room.roomType : 'Partition Flat');
  const [capacity, setCapacity] = useState(room ? (room.capacity || 7).toString() : '7');
  const [actualRentAnnual, setActualRentAnnual] = useState(room?.actualRentAnnual?.toString() || '36000');
  const [paymentTerms, setPaymentTerms] = useState<PaymentTermsType>(room?.paymentTerms || 'Quarterly');
  const [realEstateName, setRealEstateName] = useState(room?.realEstateName || building.ownerName || 'Real Estate Agency');
  const [realEstatePhone, setRealEstatePhone] = useState(room?.realEstatePhone || building.ownerPhone || '');
  const [ejariNumber, setEjariNumber] = useState(room?.ejariNumber || '');
  const [securityDepositToOwner, setSecurityDepositToOwner] = useState(room?.securityDepositToOwner?.toString() || '3000');
  const [contractStartDate, setContractStartDate] = useState(room?.contractStartDate || `01.01.${yyyy}`);
  const [contractEndDate, setContractEndDate] = useState(room?.contractEndDate || `31.12.${yyyy}`);
  const [notes, setNotes] = useState(room?.notes || '');

  // DEWA
  const [dewaAccount, setDewaAccount] = useState(room?.dewaBill?.accountNumber || '');
  const [dewaAmount, setDewaAmount] = useState(room?.dewaBill?.amount?.toString() || '850');
  const [dewaDueDate, setDewaDueDate] = useState(room?.dewaBill?.dueDate || `10.${mm}.${yyyy}`);
  const [dewaStatus, setDewaStatus] = useState<'Paid' | 'Due' | 'Overdue'>(room?.dewaBill?.status || 'Due');

  // Wi-Fi
  const [wifiProvider, setWifiProvider] = useState(room?.wifiBill?.provider || 'Du');
  const [wifiAccount, setWifiAccount] = useState(room?.wifiBill?.accountNumber || '');
  const [wifiAmount, setWifiAmount] = useState(room?.wifiBill?.amount?.toString() || '389');
  const [wifiDueDate, setWifiDueDate] = useState(room?.wifiBill?.dueDate || `15.${mm}.${yyyy}`);
  const [wifiStatus, setWifiStatus] = useState<'Paid' | 'Due' | 'Overdue'>(room?.wifiBill?.status || 'Due');

  useEffect(() => {
    if (isOpen) {
      setRoomNumber(room ? room.roomNumber : '');
      setRoomType(room ? room.roomType : 'Partition Flat');
      setCapacity(room ? (room.capacity || 7).toString() : '7');
      setActualRentAnnual(room?.actualRentAnnual?.toString() || '36000');
      setPaymentTerms(room?.paymentTerms || 'Quarterly');
      setRealEstateName(room?.realEstateName || building.ownerName || 'Real Estate Agency');
      setRealEstatePhone(room?.realEstatePhone || building.ownerPhone || '');
      setEjariNumber(room?.ejariNumber || '');
      setSecurityDepositToOwner(room?.securityDepositToOwner?.toString() || '3000');
      setContractStartDate(room?.contractStartDate || `01.01.${yyyy}`);
      setContractEndDate(room?.contractEndDate || `31.12.${yyyy}`);
      setNotes(room?.notes || '');
      setDewaAccount(room?.dewaBill?.accountNumber || '');
      setDewaAmount(room?.dewaBill?.amount?.toString() || '850');
      setDewaDueDate(room?.dewaBill?.dueDate || `10.${mm}.${yyyy}`);
      setDewaStatus(room?.dewaBill?.status || 'Due');
      setWifiProvider(room?.wifiBill?.provider || 'Du');
      setWifiAccount(room?.wifiBill?.accountNumber || '');
      setWifiAmount(room?.wifiBill?.amount?.toString() || '389');
      setWifiDueDate(room?.wifiBill?.dueDate || `15.${mm}.${yyyy}`);
      setWifiStatus(room?.wifiBill?.status || 'Due');
    }
  }, [isOpen, room, building]);

  if (!isOpen) return null;

  const isEditing = !!room;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim()) return;

    onSaveRoom({
      buildingId: building.id,
      roomNumber: roomNumber.trim(),
      roomType: roomType.trim(),
      capacity: Number(capacity) || 7,
      actualRentAnnual: Number(actualRentAnnual) || 0,
      paymentTerms,
      realEstateName: realEstateName.trim(),
      realEstatePhone: realEstatePhone.trim(),
      ejariNumber: ejariNumber.trim(),
      securityDepositToOwner: Number(securityDepositToOwner) || 0,
      contractStartDate: contractStartDate.trim(),
      contractEndDate: contractEndDate.trim(),
      notes: notes.trim(),
      dewaBill: {
        provider: 'DEWA',
        accountNumber: dewaAccount.trim(),
        amount: Number(dewaAmount) || 0,
        dueDate: dewaDueDate.trim(),
        status: dewaStatus,
      },
      wifiBill: {
        provider: wifiProvider.trim(),
        accountNumber: wifiAccount.trim(),
        amount: Number(wifiAmount) || 0,
        dueDate: wifiDueDate.trim(),
        status: wifiStatus,
      }
    }, room?.id);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-800 text-white rounded-lg border border-slate-700">
              <DoorOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {isEditing ? `Edit Room ${room.roomNumber}` : 'Add Room to Building'}
              </h3>
              <p className="text-xs text-slate-400">{building.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          
          {/* Room Number, Type & Capacity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Room / Flat Number *
              </label>
              <input
                type="text"
                required
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. 103, 304, 601"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Room Layout Type
              </label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium text-slate-900"
              >
                <option value="Partition Flat">Partition Flat</option>
                <option value="Master Bedspace">Master Bedspace</option>
                <option value="Studio Partition">Studio Partition</option>
                <option value="1BHK Bedspace">1BHK Bedspace</option>
                <option value="2BHK Partition">2BHK Partition</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-600" />
                <span>Total Capacity (Beds) *</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="e.g. 7"
                className="w-full text-sm px-3 py-2 border border-slate-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">e.g. Flat 304 accommodates 7 beds</span>
            </div>
          </div>

          {/* Real Estate Master Contract & Actual Rent */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <Building2 className="w-4 h-4 text-slate-700" />
                Real Estate Contract & Actual Flat Rent
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-mono">
                AED {Math.round((Number(actualRentAnnual) || 0) / 12).toLocaleString()} / month
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Actual Rent to Real Estate (AED/Year) *
                </label>
                <div className="relative">
                  <Coins className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    value={actualRentAnnual}
                    onChange={(e) => setActualRentAnnual(e.target.value)}
                    placeholder="e.g. 36000"
                    className="w-full text-xs pl-9 pr-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Terms</label>
                <select
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value as PaymentTermsType)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="Quarterly">Quarterly (4 Cheques)</option>
                  <option value="Semi-Annually">Semi-Annually (2 Cheques)</option>
                  <option value="Annually">Annually (1 Cheque)</option>
                  <option value="Monthly">Monthly (12 Cheques)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Real Estate / Landlord Name</label>
                <input
                  type="text"
                  value={realEstateName}
                  onChange={(e) => setRealEstateName(e.target.value)}
                  placeholder="e.g. Vienna Real Estate Management"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Real Estate Phone</label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={realEstatePhone}
                  onChange={(e) => setRealEstatePhone(e.target.value)}
                  placeholder="+971 4 399 1122"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ejari Number</label>
                <input
                  type="text"
                  value={ejariNumber}
                  onChange={(e) => setEjariNumber(e.target.value)}
                  placeholder="EJR-2026-3047"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Security Deposit to Owner (AED)</label>
                <input
                  type="number"
                  value={securityDepositToOwner}
                  onChange={(e) => setSecurityDepositToOwner(e.target.value)}
                  placeholder="3000"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </div>

          {/* DEWA Bill Section */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                <Zap className="w-4 h-4 text-slate-700" />
                DEWA Bill (Electricity & Water)
              </h4>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                dewaStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                dewaStatus === 'Due' ? 'bg-slate-200 text-slate-700 border border-slate-300' : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}>
                {dewaStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Premise / Account #</label>
                <input
                  type="text"
                  value={dewaAccount}
                  onChange={(e) => setDewaAccount(e.target.value)}
                  placeholder="2201948572"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Bill (AED)</label>
                <input
                  type="number"
                  value={dewaAmount}
                  onChange={(e) => setDewaAmount(e.target.value)}
                  placeholder="850"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="text"
                  value={dewaDueDate}
                  onChange={(e) => setDewaDueDate(e.target.value)}
                  placeholder="10.09.2026"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Status</label>
                <select
                  value={dewaStatus}
                  onChange={(e) => setDewaStatus(e.target.value as any)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="Paid">Paid</option>
                  <option value="Due">Due</option>
                  <option value="Overdue">Overdue</option>
                </select>
              </div>
            </div>
          </div>

          {/* Wi-Fi Bill Section */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                <Wifi className="w-4 h-4 text-slate-700" />
                Wi-Fi Internet Bill
              </h4>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                wifiStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                wifiStatus === 'Due' ? 'bg-slate-200 text-slate-700 border border-slate-300' : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}>
                {wifiStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Provider (Du / Etisalat)</label>
                <input
                  type="text"
                  value={wifiProvider}
                  onChange={(e) => setWifiProvider(e.target.value)}
                  placeholder="Du / Etisalat"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Plan (AED)</label>
                <input
                  type="number"
                  value={wifiAmount}
                  onChange={(e) => setWifiAmount(e.target.value)}
                  placeholder="389"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Router / Account #</label>
                <input
                  type="text"
                  value={wifiAccount}
                  onChange={(e) => setWifiAccount(e.target.value)}
                  placeholder="04-892-1140"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="text"
                  value={wifiDueDate}
                  onChange={(e) => setWifiDueDate(e.target.value)}
                  placeholder="15.09.2026"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            {isEditing && onDeleteRoom ? (
              <button
                type="button"
                onClick={() => onDeleteRoom(room.id)}
                className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Room</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-sm transition"
              >
                {isEditing ? 'Save Room Details' : 'Add Room'}
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );
};
