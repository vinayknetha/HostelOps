import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput, Avatar,
  PageHeader, Spinner, EmptyState, Pagination, cn, Icons
} from '../components/ui';
import { GuestDto } from '../services/api';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const mockGuests: GuestDto[] = [
  { id: 1, firstName: 'Rajesh', lastName: 'Kumar', email: 'rajesh.kumar@iitb.ac.in', phone: '+91-9876543210', gender: 'Male', nationality: 'Indian', idProofType: 'Aadhaar', idProofNumber: 'XXXX-XXXX-1234', organization: 'IIT Bombay', designation: 'Professor', purpose: 'Conference', address: 'Department of CSE', city: 'Mumbai', state: 'Maharashtra', country: 'India', isBlacklisted: false, totalBookings: 3, lastVisit: '2024-11-15' },
  { id: 2, firstName: 'Priya', lastName: 'Sharma', email: 'priya.sharma@gmail.com', phone: '+91-9876543211', gender: 'Female', nationality: 'Indian', idProofType: 'Passport', idProofNumber: 'K1234567', organization: 'TCS', designation: 'Manager', purpose: 'Official Visit', address: 'Techpark, Whitefield', city: 'Bangalore', state: 'Karnataka', country: 'India', isBlacklisted: false, totalBookings: 1, lastVisit: '2024-10-20' },
  { id: 3, firstName: 'Dr. Amit', lastName: 'Patel', email: 'amit.patel@stanford.edu', phone: '+1-4085551234', gender: 'Male', nationality: 'American', idProofType: 'Passport', idProofNumber: 'US789456', organization: 'Stanford University', designation: 'Research Fellow', purpose: 'Research Collaboration', address: 'Gates Building', city: 'Stanford', state: 'California', country: 'USA', isBlacklisted: false, totalBookings: 2, lastVisit: '2024-12-01' },
  { id: 4, firstName: 'Mrs. Anjali', lastName: 'Reddy', email: 'anjali.reddy@nitc.ac.in', phone: '+91-9876543212', gender: 'Female', nationality: 'Indian', idProofType: 'Aadhaar', idProofNumber: 'XXXX-XXXX-5678', organization: 'Family', designation: 'N/A', purpose: 'Family Visit', address: 'MG Road', city: 'Hyderabad', state: 'Telangana', country: 'India', isBlacklisted: false, totalBookings: 1, lastVisit: '2024-09-10' },
  { id: 5, firstName: 'John', lastName: 'Smith', email: 'john.smith@oxford.edu', phone: '+44-2071234567', gender: 'Male', nationality: 'British', idProofType: 'Passport', idProofNumber: 'UK456789', organization: 'University of Oxford', designation: 'Visiting Professor', purpose: 'Guest Lecture', address: 'Department of Physics', city: 'Oxford', state: 'Oxfordshire', country: 'UK', isBlacklisted: false, totalBookings: 1, lastVisit: '2024-08-25' },
];

const formatDate = (dateString?: string) => {
  if (!dateString) return 'Never';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const GuestCard: React.FC<{ guest: GuestDto; onClick: () => void }> = ({ guest, onClick }) => {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 cursor-pointer hover:shadow-lg transition-all"
      onClick={onClick}
    >
      <div className="flex items-start gap-4">
        <Avatar name={`${guest.firstName} ${guest.lastName}`} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-neutral-900 dark:text-white truncate">
              {guest.firstName} {guest.lastName}
            </h3>
            {guest.isBlacklisted && (
              <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-600 text-xs rounded-full">
                Blacklisted
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-500 truncate">{guest.email}</p>
          <p className="text-sm text-neutral-500">{guest.phone}</p>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-700 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-neutral-500">Organization</p>
          <p className="font-medium text-neutral-900 dark:text-white truncate">{guest.organization || 'N/A'}</p>
        </div>
        <div>
          <p className="text-neutral-500">Nationality</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.nationality || 'N/A'}</p>
        </div>
        <div>
          <p className="text-neutral-500">Total Bookings</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.totalBookings || 0}</p>
        </div>
        <div>
          <p className="text-neutral-500">Last Visit</p>
          <p className="font-medium text-neutral-900 dark:text-white">{formatDate(guest.lastVisit)}</p>
        </div>
      </div>
    </motion.div>
  );
};

const GuestDetailsModal: React.FC<{ guest: GuestDto | null; onClose: () => void }> = ({ guest, onClose }) => {
  if (!guest) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={`${guest.firstName} ${guest.lastName}`} size="lg" />
              <div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                  {guest.firstName} {guest.lastName}
                </h2>
                <p className="text-neutral-500">{guest.designation} at {guest.organization}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Email</p>
              <p className="font-medium text-sm">{guest.email}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Phone</p>
              <p className="font-medium text-sm">{guest.phone}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Gender</p>
              <p className="font-medium text-sm">{guest.gender || 'N/A'}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Nationality</p>
              <p className="font-medium text-sm">{guest.nationality || 'N/A'}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">ID Proof</p>
              <p className="font-medium text-sm">{guest.idProofType}: {guest.idProofNumber}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Purpose</p>
              <p className="font-medium text-sm">{guest.purpose || 'N/A'}</p>
            </div>
          </div>

          <div>
            <h4 className="font-medium mb-2">Address</h4>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              {guest.address}, {guest.city}, {guest.state}, {guest.country}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-primary-50 dark:bg-primary-900/20 rounded-xl text-center">
              <p className="text-2xl font-bold text-primary-600">{guest.totalBookings || 0}</p>
              <p className="text-sm text-primary-600">Total Bookings</p>
            </div>
            <div className="p-4 bg-neutral-50 dark:bg-neutral-700/50 rounded-xl text-center">
              <p className="text-lg font-bold text-neutral-900 dark:text-white">{formatDate(guest.lastVisit)}</p>
              <p className="text-sm text-neutral-500">Last Visit</p>
            </div>
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button variant="primary" className="flex-1">
              <Icons.CalendarPlus className="w-4 h-4 mr-2" />
              New Booking
            </Button>
            <Button variant="outline">
              <Icons.Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
            <Button variant="ghost" className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
              <Icons.Ban className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const GuestsPage: React.FC = () => {
  const [guests, setGuests] = useState<GuestDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGuest, setSelectedGuest] = useState<GuestDto | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    loadGuests();
  }, []);

  const loadGuests = async () => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setGuests(mockGuests);
    } catch (error) {
      console.error('Failed to load guests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredGuests = useMemo(() => {
    return guests.filter((guest) => {
      const fullName = `${guest.firstName} ${guest.lastName}`.toLowerCase();
      const query = searchQuery.toLowerCase();
      return fullName.includes(query) || 
             guest.email.toLowerCase().includes(query) ||
             guest.phone.includes(query) ||
             guest.organization?.toLowerCase().includes(query);
    });
  }, [guests, searchQuery]);

  const paginatedGuests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGuests.slice(start, start + pageSize);
  }, [filteredGuests, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredGuests.length / pageSize);

  const stats = useMemo(() => ({
    total: guests.length,
    active: guests.filter(g => !g.isBlacklisted).length,
    blacklisted: guests.filter(g => g.isBlacklisted).length,
    international: guests.filter(g => g.nationality !== 'Indian').length,
  }), [guests]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="Guest Management"
        description="Manage guest profiles and booking history"
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
              Add Guest
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center">
                <Icons.Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{stats.total}</p>
                <p className="text-sm text-blue-600 dark:text-blue-500">Total Guests</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/50 rounded-xl flex items-center justify-center">
                <Icons.UserCheck className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{stats.active}</p>
                <p className="text-sm text-green-600 dark:text-green-500">Active Guests</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border-purple-200 dark:border-purple-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/50 rounded-xl flex items-center justify-center">
                <Icons.Globe className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{stats.international}</p>
                <p className="text-sm text-purple-600 dark:text-purple-500">International</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border-red-200 dark:border-red-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/50 rounded-xl flex items-center justify-center">
                <Icons.Ban className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-red-700 dark:text-red-400">{stats.blacklisted}</p>
                <p className="text-sm text-red-600 dark:text-red-500">Blacklisted</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <SearchInput
                  placeholder="Search by name, email, phone or organization..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <div className="flex gap-3">
                <div className="flex border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      'p-2.5 transition-colors',
                      viewMode === 'grid' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    )}
                  >
                    <Icons.LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={cn(
                      'p-2.5 transition-colors',
                      viewMode === 'list' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    )}
                  >
                    <Icons.List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {filteredGuests.length === 0 ? (
        <EmptyState
          icon={<Icons.Users className="w-full h-full" />}
          title="No guests found"
          description="Try adjusting your search or add a new guest"
          action={
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
              Add Guest
            </Button>
          }
        />
      ) : viewMode === 'grid' ? (
        <motion.div variants={containerVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedGuests.map((guest) => (
            <GuestCard key={guest.id} guest={guest} onClick={() => setSelectedGuest(guest)} />
          ))}
        </motion.div>
      ) : (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 dark:bg-neutral-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Guest</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Contact</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Organization</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Nationality</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Bookings</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Last Visit</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {paginatedGuests.map((guest) => (
                    <tr key={guest.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer" onClick={() => setSelectedGuest(guest)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={`${guest.firstName} ${guest.lastName}`} size="sm" />
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">{guest.firstName} {guest.lastName}</p>
                            <p className="text-xs text-neutral-500">{guest.designation}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{guest.email}</p>
                        <p className="text-xs text-neutral-500">{guest.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">{guest.organization || 'N/A'}</td>
                      <td className="px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">{guest.nationality}</td>
                      <td className="px-4 py-3 text-sm font-medium text-primary-600">{guest.totalBookings || 0}</td>
                      <td className="px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">{formatDate(guest.lastVisit)}</td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedGuest(guest); }}>
                          <Icons.Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      )}

      {totalPages > 1 && (
        <motion.div variants={itemVariants} className="flex justify-center">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </motion.div>
      )}

      {selectedGuest && (
        <GuestDetailsModal guest={selectedGuest} onClose={() => setSelectedGuest(null)} />
      )}
    </motion.div>
  );
};

export default GuestsPage;
