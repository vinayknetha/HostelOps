import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput, Avatar,
  PageHeader, Spinner, EmptyState, Pagination, Icons
} from '../components/ui';

interface Guest {
  guestid: string;
  firstname: string;
  lastname: string;
  email: string;
  phone: string;
  gender: string;
  idprooftype: string;
  idproofnumber: string;
  organization: string;
  designation: string;
  address: string;
  city: string;
  state: string;
  country: string;
  total_bookings: number;
  createdat: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const formatDate = (dateString?: string) => {
  if (!dateString) return 'Never';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const GuestCard: React.FC<{ guest: Guest; onClick: () => void }> = ({ guest, onClick }) => {
  const fullName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim() || 'Guest';
  
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 cursor-pointer hover:shadow-lg transition-all"
      onClick={onClick}
    >
      <div className="flex items-start gap-4">
        <Avatar name={fullName} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-neutral-900 dark:text-white truncate">
              {fullName}
            </h3>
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
          <p className="text-neutral-500">Designation</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.designation || 'N/A'}</p>
        </div>
        <div>
          <p className="text-neutral-500">Total Bookings</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.total_bookings || 0}</p>
        </div>
        <div>
          <p className="text-neutral-500">Registered</p>
          <p className="font-medium text-neutral-900 dark:text-white">{formatDate(guest.createdat)}</p>
        </div>
      </div>
    </motion.div>
  );
};

const GuestDetailsModal: React.FC<{ guest: Guest | null; onClose: () => void }> = ({ guest, onClose }) => {
  if (!guest) return null;
  const fullName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim() || 'Guest';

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
              <Avatar name={fullName} size="lg" />
              <div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                  {fullName}
                </h2>
                <p className="text-neutral-500">{guest.designation} at {guest.organization}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Contact Information</h3>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Icons.Mail className="w-4 h-4 text-neutral-400" />
                <span className="text-neutral-900 dark:text-white">{guest.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Icons.Phone className="w-4 h-4 text-neutral-400" />
                <span className="text-neutral-900 dark:text-white">{guest.phone}</span>
              </div>
              {guest.address && (
                <div className="flex items-center gap-3">
                  <Icons.MapPin className="w-4 h-4 text-neutral-400" />
                  <span className="text-neutral-900 dark:text-white">
                    {[guest.address, guest.city, guest.state, guest.country].filter(Boolean).join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Identification</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-neutral-500">ID Type</p>
                <p className="font-medium text-neutral-900 dark:text-white">{guest.idprooftype || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-500">ID Number</p>
                <p className="font-medium text-neutral-900 dark:text-white">{guest.idproofnumber || 'N/A'}</p>
              </div>
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Booking History</h3>
            <div className="bg-neutral-100 dark:bg-neutral-700/50 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{guest.total_bookings || 0}</p>
              <p className="text-sm text-neutral-500">Total Bookings</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const GuestsPage: React.FC = () => {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    loadGuests();
  }, []);

  const loadGuests = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/guests');
      const data = await response.json();
      setGuests(data);
    } catch (error) {
      console.error('Failed to load guests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredGuests = useMemo(() => {
    if (!searchQuery) return guests;
    const query = searchQuery.toLowerCase();
    return guests.filter(g =>
      `${g.firstname} ${g.lastname}`.toLowerCase().includes(query) ||
      g.email?.toLowerCase().includes(query) ||
      g.phone?.includes(query) ||
      g.organization?.toLowerCase().includes(query)
    );
  }, [guests, searchQuery]);

  const paginatedGuests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGuests.slice(start, start + pageSize);
  }, [filteredGuests, currentPage]);

  const totalPages = Math.ceil(filteredGuests.length / pageSize);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Guests"
        description="Manage guest profiles and history"
        actions={
          <Button className="gap-2">
            <Icons.Plus className="w-4 h-4" />
            Add Guest
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4 mb-6">
            <SearchInput
              placeholder="Search guests by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-md"
            />
            <div className="text-sm text-slate-400">
              {filteredGuests.length} guest{filteredGuests.length !== 1 ? 's' : ''}
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : filteredGuests.length === 0 ? (
            <EmptyState
              icon={<Icons.Users className="w-12 h-12" />}
              title="No guests found"
              description={searchQuery ? "Try adjusting your search" : "Guest records will appear here"}
            />
          ) : (
            <>
              <motion.div
                variants={containerVariants}
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {paginatedGuests.map((guest) => (
                  <GuestCard
                    key={guest.guestid}
                    guest={guest}
                    onClick={() => setSelectedGuest(guest)}
                  />
                ))}
              </motion.div>

              {totalPages > 1 && (
                <div className="mt-6">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <GuestDetailsModal
        guest={selectedGuest}
        onClose={() => setSelectedGuest(null)}
      />
    </motion.div>
  );
};

export default GuestsPage;
