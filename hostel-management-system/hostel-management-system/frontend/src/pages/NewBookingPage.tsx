import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Card, CardContent, CardHeader, Button, Input, PageHeader, Icons
} from '../components/ui';
import { FacultyEmailLookup } from '../components/FacultyEmailLookup';
import toast from 'react-hot-toast';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const hostels = [
  { id: 1, name: 'Mega Hostel' },
  { id: 2, name: 'Ladies Hostel A' },
  { id: 3, name: 'Guest House' },
  { id: 4, name: 'VIP Suite' },
];

const roomTypes = [
  { id: 1, name: 'Single Room', price: 1200 },
  { id: 2, name: 'Double Room', price: 1800 },
  { id: 3, name: 'Deluxe Room', price: 2500 },
  { id: 4, name: 'Suite', price: 5000 },
];

const NewBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    hostelId: '',
    roomTypeId: '',
    checkInDate: '',
    checkOutDate: '',
    numberOfGuests: 1,
    purpose: '',
    specialRequests: '',
    invitedBy: '',
    invitedByEmail: '',
    invitedByDepartment: '',
    invitedByDesignation: '',
    invitedByContact: '',
  });

  const departments = [
    'Computer Science & Engineering',
    'Electrical Engineering',
    'Electronics & Communication',
    'Mechanical Engineering',
    'Civil Engineering',
    'Chemical Engineering',
    'Architecture',
    'Mathematics',
    'Physics',
    'Chemistry',
    'Management Studies',
    'Biotechnology',
    'External Organization',
    'Other',
  ];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const bookingNumber = `BK-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;
      
      toast.success(`Booking ${bookingNumber} created successfully!`);
      navigate('/bookings');
    } catch (error) {
      toast.error('Failed to create booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRoomType = roomTypes.find(r => r.id === Number(formData.roomTypeId));
  const checkIn = formData.checkInDate ? new Date(formData.checkInDate) : null;
  const checkOut = formData.checkOutDate ? new Date(formData.checkOutDate) : null;
  const nights = checkIn && checkOut ? Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)) : 0;
  const subtotal = selectedRoomType && nights > 0 ? selectedRoomType.price * nights : 0;
  const tax = subtotal * 0.18;
  const total = subtotal + tax;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="New Booking"
        description="Create a new guest booking"
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Bookings', href: '/bookings' },
          { label: 'New Booking' },
        ]}
      />

      <form onSubmit={handleSubmit}>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Icons.User className="w-5 h-5 text-primary-600" />
                    Guest Information
                  </h3>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      label="Guest Name"
                      name="guestName"
                      value={formData.guestName}
                      onChange={handleChange}
                      placeholder="Enter guest's full name"
                      required
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      name="guestEmail"
                      value={formData.guestEmail}
                      onChange={handleChange}
                      placeholder="guest@example.com"
                      required
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      label="Phone Number"
                      type="tel"
                      name="guestPhone"
                      value={formData.guestPhone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      required
                    />
                    <Input
                      label="Number of Guests"
                      type="number"
                      name="numberOfGuests"
                      value={formData.numberOfGuests}
                      onChange={handleChange}
                      min={1}
                      max={10}
                      required
                    />
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Icons.Building2 className="w-5 h-5 text-primary-600" />
                    Accommodation Details
                  </h3>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Hostel
                      </label>
                      <select
                        name="hostelId"
                        value={formData.hostelId}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      >
                        <option value="">Select a hostel</option>
                        {hostels.map(hostel => (
                          <option key={hostel.id} value={hostel.id}>{hostel.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Room Type
                      </label>
                      <select
                        name="roomTypeId"
                        value={formData.roomTypeId}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      >
                        <option value="">Select room type</option>
                        {roomTypes.map(room => (
                          <option key={room.id} value={room.id}>
                            {room.name} - ₹{room.price}/night
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      label="Check-in Date"
                      type="date"
                      name="checkInDate"
                      value={formData.checkInDate}
                      onChange={handleChange}
                      min={new Date().toISOString().split('T')[0]}
                      required
                    />
                    <Input
                      label="Check-out Date"
                      type="date"
                      name="checkOutDate"
                      value={formData.checkOutDate}
                      onChange={handleChange}
                      min={formData.checkInDate || new Date().toISOString().split('T')[0]}
                      required
                    />
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Icons.FileText className="w-5 h-5 text-primary-600" />
                    Additional Information
                  </h3>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    label="Purpose of Visit"
                    name="purpose"
                    value={formData.purpose}
                    onChange={handleChange}
                    placeholder="e.g., Conference, Research Collaboration, Family Visit"
                    required
                  />
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Special Requests (Optional)
                    </label>
                    <textarea
                      name="specialRequests"
                      value={formData.specialRequests}
                      onChange={handleChange}
                      rows={3}
                      placeholder="Any special requirements or requests..."
                      className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                    />
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card className="border-amber-200 dark:border-amber-800">
                <CardHeader>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Icons.UserCheck className="w-5 h-5 text-amber-600" />
                    Invited By (Mandatory)
                  </h3>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 mb-4">
                    <p className="text-sm text-amber-700 dark:text-amber-400">
                      All guest bookings require an inviting faculty/staff member from NITC. This information is mandatory for approval.
                    </p>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      label="Faculty/Staff Name"
                      name="invitedBy"
                      value={formData.invitedBy}
                      onChange={handleChange}
                      placeholder="Name of inviting faculty/staff"
                      required
                    />
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Department
                      </label>
                      <select
                        name="invitedByDepartment"
                        value={formData.invitedByDepartment}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      >
                        <option value="">Select department</option>
                        {departments.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      label="Designation"
                      name="invitedByDesignation"
                      value={formData.invitedByDesignation}
                      onChange={handleChange}
                      placeholder="e.g., Professor, Associate Professor"
                    />
                    <Input
                      label="Contact Number"
                      name="invitedByContact"
                      value={formData.invitedByContact}
                      onChange={handleChange}
                      placeholder="Phone number"
                    />
                  </div>
                  <FacultyEmailLookup
                    value={formData.invitedByEmail}
                    onChange={(email, resolved) => {
                      setFormData(prev => ({ ...prev, invitedByEmail: email }));
                      if (resolved) {
                        setFormData(prev => ({
                          ...prev,
                          invitedBy: resolved.fullName || prev.invitedBy,
                          invitedByDesignation: resolved.designation || prev.invitedByDesignation,
                        }));
                      }
                    }}
                  />
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <div className="space-y-6">
            <motion.div variants={itemVariants}>
              <Card className="sticky top-6">
                <CardHeader>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                    Booking Summary
                  </h3>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedRoomType && nights > 0 ? (
                    <>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Room Type</span>
                          <span className="font-medium text-neutral-900 dark:text-white">{selectedRoomType.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Duration</span>
                          <span className="font-medium text-neutral-900 dark:text-white">{nights} night{nights > 1 ? 's' : ''}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Rate</span>
                          <span className="font-medium text-neutral-900 dark:text-white">₹{selectedRoomType.price}/night</span>
                        </div>
                      </div>
                      <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4 space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Subtotal</span>
                          <span className="text-neutral-900 dark:text-white">₹{subtotal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Tax (18% GST)</span>
                          <span className="text-neutral-900 dark:text-white">₹{tax.toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold text-neutral-900 dark:text-white">Total</span>
                          <span className="text-2xl font-bold text-primary-600">₹{total.toLocaleString()}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-8 text-neutral-500">
                      <Icons.Calculator className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Select room type and dates to see pricing</p>
                    </div>
                  )}

                  <div className="pt-4 space-y-3">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      isLoading={isSubmitting}
                      disabled={!selectedRoomType || nights <= 0 || !formData.invitedBy || !formData.invitedByDepartment}
                    >
                      Create Booking
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate('/bookings')}
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </form>
    </motion.div>
  );
};

export default NewBookingPage;
