import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, CardContent, Button, PageHeader, Spinner, Badge, Icons
} from '../components/ui';
import type { HostelDetails, HostelFloor, HostelContact, HostelAmenity, HostelNotice, HostelGalleryImage } from '../types/hostel';
import { defaultAmenities, amenityCategories } from '../types/hostel';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const HostelEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = id === 'new';
  const [isLoading, setIsLoading] = useState(!isNew);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [contactRoles, setContactRoles] = useState<Array<{ code: string; name: string }>>([]);
  
  const [hostel, setHostel] = useState<Partial<HostelDetails>>({
    hostelCode: '',
    hostelName: '',
    buildingName: '',
    gender: 'Boys',
    shortDescription: '',
    fullDescription: '',
    studentTypes: ['UG'],
    heroImage: '',
    isActive: true,
    isFeatured: false,
    buildingType: 'RCC Concrete',
    numberOfFloors: 4,
    yearEstablished: new Date().getFullYear(),
    address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 0,
    totalBeds: 0,
    singleRooms: 0,
    doubleRooms: 0,
    tripleRooms: 0,
    floors: [],
    contacts: [],
    amenities: [],
    gallery: [],
    notices: [],
  });

  useEffect(() => {
    if (!isNew && id) {
      loadHostel();
    }
  }, [id]);

  useEffect(() => {
    // Fetch contact roles from API
    const fetchRoles = async () => {
      try {
        const response = await fetch('/api/v1/config/roles');
        if (response.ok) {
          const data = await response.json();
          const roles = data?.data || data || [];
          // Filter to only show relevant contact roles
          const contactRolesCodes = ['WARDEN', 'CARETAKER', 'HOSTEL_ADMIN', 'STAFF'];
          const filtered = roles.filter((r: any) => contactRolesCodes.includes(r.code));
          setContactRoles(filtered.length > 0 ? filtered : [
            { code: 'WARDEN', name: 'Warden' },
            { code: 'CARETAKER', name: 'Caretaker' },
            { code: 'HOSTEL_ADMIN', name: 'Hostel Administrator' },
            { code: 'STAFF', name: 'Staff' },
          ]);
        }
      } catch (error) {
        console.error('Failed to fetch roles:', error);
        // Fallback to default roles
        setContactRoles([
          { code: 'WARDEN', name: 'Warden' },
          { code: 'CARETAKER', name: 'Caretaker' },
          { code: 'HOSTEL_ADMIN', name: 'Hostel Administrator' },
          { code: 'STAFF', name: 'Staff' },
        ]);
      }
    };
    fetchRoles();
  }, []);

  const loadHostel = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const [hostelRes, galleryRes] = await Promise.all([
        fetch(`/api/v1/hostels/${id}`),
        fetch(`/api/v1/hostels/${id}/gallery`),
      ]);
      
      const hostelJson = hostelRes.ok ? await hostelRes.json() : null;
      // Handle wrapped response { success: true, data: {...} }
      const hostelData = hostelJson?.data || hostelJson;
      const galleryData = galleryRes.ok ? await galleryRes.json() : [];
      
      if (!hostelData) {
        console.error('Hostel not found');
        navigate('/hostels');
        return;
      }

      const galleryImages: HostelGalleryImage[] = (Array.isArray(galleryData) ? galleryData : []).map((img: any) => ({
        id: img.imageid || img.id,
        url: img.imageurl || img.url,
        title: img.title || '',
        category: img.category || 'Exterior',
      }));
      
      // Map API response (camelCase) to component state
      setHostel({
        hostelId: id,
        hostelCode: hostelData.code || hostelData.hostelcode || '',
        hostelName: hostelData.name || hostelData.hostelname || '',
        buildingName: hostelData.buildingName || hostelData.buildingname || hostelData.name || '',
        gender: hostelData.type || hostelData.hosteltype || 'Boys',
        shortDescription: hostelData.description?.substring(0, 100) || '',
        fullDescription: hostelData.description || '',
        studentTypes: ['UG', 'PG'],
        heroImage: hostelData.imageUrl || hostelData.imageurl || '',
        isActive: hostelData.isActive ?? hostelData.isactive ?? true,
        isFeatured: false,
        buildingType: 'RCC Concrete',
        numberOfFloors: 4,
        yearEstablished: 1965,
        address: hostelData.address || 'NIT Campus, Kozhikode - 673601',
        totalRooms: hostelData.totalRooms || hostelData.totalrooms || 0,
        totalBeds: hostelData.totalBeds || hostelData.totalbeds || 0,
        singleRooms: 0,
        doubleRooms: 0,
        tripleRooms: hostelData.totalRooms || hostelData.totalrooms || 0,
        floors: [],
        contacts: (hostelData.contactEmail || hostelData.contactemail) ? [
          { 
            id: '1', 
            name: hostelData.warden?.fullName || hostelData.warden?.firstName || 'Contact', 
            type: 'Warden', 
            phone: hostelData.contactPhone || hostelData.contactphone || '', 
            email: hostelData.contactEmail || hostelData.contactemail || '', 
            department: '', 
            designation: '', 
            isPrimary: true 
          },
        ] : [],
        amenities: [
          { category: 'Room', items: ['Bed', 'Mattress', 'Study Table', 'Chair', 'Cupboard', 'Fan', 'Light'] },
          { category: 'Technology', items: ['WiFi', 'LAN Connection'] },
        ],
        gallery: galleryImages,
        notices: [],
      });
    } catch (error) {
      console.error('Failed to load hostel:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload = {
        code: hostel.hostelCode,
        name: hostel.hostelName,
        type: hostel.gender,
        description: hostel.fullDescription,
        address: hostel.address,
        totalRooms: hostel.totalRooms,
        totalBeds: hostel.totalBeds,
        contactPhone: hostel.contacts?.[0]?.phone,
        contactEmail: hostel.contacts?.[0]?.email,
        imageUrl: hostel.heroImage,
        isActive: hostel.isActive,
      };

      const url = isNew ? '/api/v1/hostels' : `/api/v1/hostels/${id}`;
      const method = isNew ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        navigate('/hostels');
      } else {
        const error = await response.json();
        console.error('Failed to save hostel:', error);
        alert('Failed to save hostel. Please try again.');
      }
    } catch (error) {
      console.error('Failed to save hostel:', error);
      alert('Failed to save hostel. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const updateField = <K extends keyof HostelDetails>(field: K, value: HostelDetails[K]) => {
    setHostel(prev => ({ ...prev, [field]: value }));
  };

  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: <Icons.FileText className="w-4 h-4" /> },
    { id: 'building', label: 'Building', icon: <Icons.Building className="w-4 h-4" /> },
    { id: 'floors', label: 'Floors', icon: <Icons.Layers className="w-4 h-4" /> },
    { id: 'contacts', label: 'Contacts', icon: <Icons.Users className="w-4 h-4" /> },
    { id: 'amenities', label: 'Amenities', icon: <Icons.Star className="w-4 h-4" /> },
    { id: 'gallery', label: 'Gallery', icon: <Icons.Image className="w-4 h-4" /> },
    { id: 'notices', label: 'Notices', icon: <Icons.Bell className="w-4 h-4" /> },
  ];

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
        title={isNew ? 'Add New Hostel' : `Edit ${hostel.hostelName}`}
        description={isNew ? 'Create a new hostel entry' : 'Update hostel information'}
        actions={
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate('/hostels')}>Cancel</Button>
            <Button variant="primary" onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Spinner size="sm" className="mr-2" /> : <Icons.Save className="w-4 h-4 mr-2" />}
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants}>
        <Card>
          <div className="border-b border-neutral-200 dark:border-neutral-700">
            <div className="flex overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <CardContent className="p-6">
            {activeTab === 'basic' && <BasicInfoTab hostel={hostel} updateField={updateField} />}
            {activeTab === 'building' && <BuildingTab hostel={hostel} updateField={updateField} />}
            {activeTab === 'floors' && <FloorsEditTab hostel={hostel} updateField={updateField} />}
            {activeTab === 'contacts' && <ContactsEditTab hostel={hostel} updateField={updateField} contactRoles={contactRoles} />}
            {activeTab === 'amenities' && <AmenitiesEditTab hostel={hostel} updateField={updateField} />}
            {activeTab === 'gallery' && <GalleryEditTab hostel={hostel} updateField={updateField} />}
            {activeTab === 'notices' && <NoticesEditTab hostel={hostel} updateField={updateField} />}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
};

interface TabProps {
  hostel: Partial<HostelDetails>;
  updateField: <K extends keyof HostelDetails>(field: K, value: HostelDetails[K]) => void;
}

const InputField: React.FC<{
  label: string;
  value: string | number | undefined;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}> = ({ label, value, onChange, type = 'text', placeholder, required }) => (
  <div>
    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <input
      type={type}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
    />
  </div>
);

const SelectField: React.FC<{
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}> = ({ label, value, onChange, options }) => (
  <div>
    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{label}</label>
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  </div>
);

const CheckboxField: React.FC<{
  label: string;
  checked: boolean | undefined;
  onChange: (checked: boolean) => void;
  description?: string;
}> = ({ label, checked, onChange, description }) => (
  <label className="flex items-start gap-3 cursor-pointer">
    <input
      type="checkbox"
      checked={checked || false}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-1 w-5 h-5 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
    />
    <div>
      <span className="font-medium text-neutral-900 dark:text-white">{label}</span>
      {description && <p className="text-sm text-neutral-500">{description}</p>}
    </div>
  </label>
);

const BasicInfoTab: React.FC<TabProps> = ({ hostel, updateField }) => {
  const studentTypeOptions = ['UG', 'PG', 'PhD', 'Staff', 'Guest'];

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <InputField label="Hostel Code" value={hostel.hostelCode} onChange={(v) => updateField('hostelCode', v)} required placeholder="e.g., A-HOSTEL" />
        <InputField label="Hostel Name" value={hostel.hostelName} onChange={(v) => updateField('hostelName', v)} required placeholder="e.g., A Hostel" />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <InputField label="Building Name" value={hostel.buildingName} onChange={(v) => updateField('buildingName', v)} placeholder="e.g., Block A" />
        <SelectField
          label="Gender"
          value={hostel.gender}
          onChange={(v) => updateField('gender', v as HostelDetails['gender'])}
          options={[
            { value: 'Boys', label: 'Boys' },
            { value: 'Girls', label: 'Girls' },
            { value: 'Mixed', label: 'Mixed' },
            { value: 'Guest', label: 'Guest House' },
          ]}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Short Description</label>
        <input
          type="text"
          value={hostel.shortDescription || ''}
          onChange={(e) => updateField('shortDescription', e.target.value)}
          maxLength={150}
          placeholder="Brief description (max 150 chars)"
          className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
        />
        <p className="text-xs text-neutral-400 mt-1">{(hostel.shortDescription || '').length}/150 characters</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Full Description</label>
        <textarea
          value={hostel.fullDescription || ''}
          onChange={(e) => updateField('fullDescription', e.target.value)}
          rows={4}
          placeholder="Detailed description of the hostel..."
          className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Student Types</label>
        <div className="flex flex-wrap gap-3">
          {studentTypeOptions.map((type) => (
            <label key={type} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={(hostel.studentTypes || []).includes(type)}
                onChange={(e) => {
                  const current = hostel.studentTypes || [];
                  if (e.target.checked) {
                    updateField('studentTypes', [...current, type]);
                  } else {
                    updateField('studentTypes', current.filter(t => t !== type));
                  }
                }}
                className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-neutral-700 dark:text-neutral-300">{type}</span>
            </label>
          ))}
        </div>
      </div>

      <InputField label="Hero Image URL" value={hostel.heroImage} onChange={(v) => updateField('heroImage', v)} placeholder="https://..." />

      <div className="flex gap-6">
        <CheckboxField label="Active" checked={hostel.isActive} onChange={(v) => updateField('isActive', v)} description="Hostel is operational" />
        <CheckboxField label="Featured" checked={hostel.isFeatured} onChange={(v) => updateField('isFeatured', v)} description="Show on homepage" />
      </div>
    </div>
  );
};

const BuildingTab: React.FC<TabProps> = ({ hostel, updateField }) => (
  <div className="space-y-6">
    <div className="grid md:grid-cols-2 gap-6">
      <SelectField
        label="Building Type"
        value={hostel.buildingType}
        onChange={(v) => updateField('buildingType', v as HostelDetails['buildingType'])}
        options={[
          { value: 'RCC Concrete', label: 'RCC Concrete' },
          { value: 'Steel Frame', label: 'Steel Frame' },
          { value: 'Wooden Cottage', label: 'Wooden Cottage' },
          { value: 'Prefab', label: 'Prefab' },
          { value: 'Mixed', label: 'Mixed' },
        ]}
      />
      <InputField label="Number of Floors" type="number" value={hostel.numberOfFloors} onChange={(v) => updateField('numberOfFloors', parseInt(v) || 0)} />
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <InputField label="Year Established" type="number" value={hostel.yearEstablished} onChange={(v) => updateField('yearEstablished', parseInt(v) || undefined)} placeholder="e.g., 1965" />
      <InputField label="Address" value={hostel.address} onChange={(v) => updateField('address', v)} />
    </div>

    <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
      <h4 className="font-semibold text-neutral-900 dark:text-white mb-4">Room Statistics</h4>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <InputField label="Total Rooms" type="number" value={hostel.totalRooms} onChange={(v) => updateField('totalRooms', parseInt(v) || 0)} />
        <InputField label="Total Beds" type="number" value={hostel.totalBeds} onChange={(v) => updateField('totalBeds', parseInt(v) || 0)} />
        <InputField label="Single Rooms" type="number" value={hostel.singleRooms} onChange={(v) => updateField('singleRooms', parseInt(v) || 0)} />
        <InputField label="Double Rooms" type="number" value={hostel.doubleRooms} onChange={(v) => updateField('doubleRooms', parseInt(v) || 0)} />
        <InputField label="Triple Rooms" type="number" value={hostel.tripleRooms} onChange={(v) => updateField('tripleRooms', parseInt(v) || 0)} />
      </div>
    </div>
  </div>
);

const FloorsEditTab: React.FC<TabProps> = ({ hostel, updateField }) => {
  const floors = hostel.floors || [];

  const addFloor = () => {
    const newFloor: HostelFloor = {
      id: Date.now().toString(),
      floorNumber: floors.length,
      floorName: `Floor ${floors.length}`,
      singleRooms: 0,
      doubleRooms: 0,
      tripleRooms: 0,
      toilets: 0,
      bathrooms: 0,
      specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false },
    };
    updateField('floors', [...floors, newFloor]);
  };

  const updateFloor = (index: number, field: keyof HostelFloor, value: any) => {
    const updated = [...floors];
    updated[index] = { ...updated[index], [field]: value };
    updateField('floors', updated);
  };

  const updateSpecialRoom = (index: number, room: keyof HostelFloor['specialRooms'], value: boolean) => {
    const updated = [...floors];
    updated[index] = { ...updated[index], specialRooms: { ...updated[index].specialRooms, [room]: value } };
    updateField('floors', updated);
  };

  const removeFloor = (index: number) => {
    updateField('floors', floors.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-neutral-900 dark:text-white">Floor Configuration</h3>
        <Button variant="outline" size="sm" onClick={addFloor}>
          <Icons.Plus className="w-4 h-4 mr-1" /> Add Floor
        </Button>
      </div>

      {floors.length === 0 ? (
        <div className="text-center py-12 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
          <Icons.Layers className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
          <p className="text-neutral-500">No floors configured</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={addFloor}>Add First Floor</Button>
        </div>
      ) : (
        floors.map((floor, idx) => (
          <Card key={floor.id}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <input
                    type="text"
                    value={floor.floorName}
                    onChange={(e) => updateFloor(idx, 'floorName', e.target.value)}
                    className="font-semibold text-lg bg-transparent border-b border-transparent hover:border-neutral-300 focus:border-primary-500 focus:outline-none text-neutral-900 dark:text-white"
                  />
                  <span className="text-sm text-neutral-500">Floor {floor.floorNumber}</span>
                </div>
                <button onClick={() => removeFloor(idx)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg">
                  <Icons.Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 md:grid-cols-5 gap-4 mb-4">
                <div>
                  <label className="text-xs text-neutral-500">Single</label>
                  <input type="number" value={floor.singleRooms} onChange={(e) => updateFloor(idx, 'singleRooms', parseInt(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Double</label>
                  <input type="number" value={floor.doubleRooms} onChange={(e) => updateFloor(idx, 'doubleRooms', parseInt(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Triple</label>
                  <input type="number" value={floor.tripleRooms} onChange={(e) => updateFloor(idx, 'tripleRooms', parseInt(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Toilets</label>
                  <input type="number" value={floor.toilets} onChange={(e) => updateFloor(idx, 'toilets', parseInt(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Bathrooms</label>
                  <input type="number" value={floor.bathrooms} onChange={(e) => updateFloor(idx, 'bathrooms', parseInt(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {Object.entries(floor.specialRooms).map(([room, checked]) => (
                  <label key={room} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => updateSpecialRoom(idx, room as keyof HostelFloor['specialRooms'], e.target.checked)}
                      className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-neutral-600 dark:text-neutral-400 capitalize">{room.replace(/([A-Z])/g, ' $1').trim()}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};

const ContactsEditTab: React.FC<TabProps & { contactRoles: Array<{ code: string; name: string }> }> = ({ hostel, updateField, contactRoles }) => {
  const contacts = hostel.contacts || [];

  const addContact = () => {
    const newContact: HostelContact = {
      id: Date.now().toString(),
      name: '',
      type: contactRoles.length > 0 ? contactRoles[0].name : 'Warden',
      phone: '',
      email: '',
      department: '',
      designation: '',
      isPrimary: contacts.length === 0,
    };
    updateField('contacts', [...contacts, newContact]);
  };

  const updateContact = (index: number, field: keyof HostelContact, value: any) => {
    const updated = [...contacts];
    updated[index] = { ...updated[index], [field]: value };
    updateField('contacts', updated);
  };

  const removeContact = (index: number) => {
    updateField('contacts', contacts.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-neutral-900 dark:text-white">Contact Information</h3>
        <Button variant="outline" size="sm" onClick={addContact}>
          <Icons.Plus className="w-4 h-4 mr-1" /> Add Contact
        </Button>
      </div>

      {contacts.length === 0 ? (
        <div className="text-center py-12 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
          <Icons.Users className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
          <p className="text-neutral-500">No contacts added</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={addContact}>Add First Contact</Button>
        </div>
      ) : (
        contacts.map((contact, idx) => (
          <Card key={contact.id}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-neutral-900 dark:text-white">Contact {idx + 1}</h4>
                  {contact.isPrimary && <Badge variant="primary">Primary</Badge>}
                </div>
                <button onClick={() => removeContact(idx)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg">
                  <Icons.Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-neutral-500">Name</label>
                  <input type="text" value={contact.name} onChange={(e) => updateContact(idx, 'name', e.target.value)} placeholder="Full Name" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Type</label>
                  <select value={contact.type} onChange={(e) => updateContact(idx, 'type', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white">
                    {contactRoles.map((role) => (
                      <option key={role.code} value={role.name}>{role.name}</option>
                    ))}
                    {contactRoles.length === 0 && (
                      <>
                        <option value="Warden">Warden</option>
                        <option value="Caretaker">Caretaker</option>
                        <option value="Hostel Administrator">Hostel Administrator</option>
                        <option value="Staff">Staff</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Phone</label>
                  <input type="tel" value={contact.phone} onChange={(e) => updateContact(idx, 'phone', e.target.value)} placeholder="0495-XXXXXXX" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Email</label>
                  <input type="email" value={contact.email} onChange={(e) => updateContact(idx, 'email', e.target.value)} placeholder="email@nitc.ac.in" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Department</label>
                  <input type="text" value={contact.department || ''} onChange={(e) => updateContact(idx, 'department', e.target.value)} placeholder="e.g., Computer Science" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs text-neutral-500">Designation</label>
                  <input type="text" value={contact.designation || ''} onChange={(e) => updateContact(idx, 'designation', e.target.value)} placeholder="e.g., Associate Professor" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                </div>
              </div>

              <div className="mt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contact.isPrimary}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const updated = contacts.map((c, i) => ({ ...c, isPrimary: i === idx }));
                        updateField('contacts', updated);
                      } else {
                        updateContact(idx, 'isPrimary', false);
                      }
                    }}
                    className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">Primary Contact</span>
                </label>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};

const AmenitiesEditTab: React.FC<TabProps> = ({ hostel, updateField }) => {
  const amenities = hostel.amenities || [];

  const toggleAmenity = (category: HostelAmenity['category'], item: string) => {
    const catIndex = amenities.findIndex(a => a.category === category);
    if (catIndex === -1) {
      updateField('amenities', [...amenities, { category, items: [item] }]);
    } else {
      const updated = [...amenities];
      const items = updated[catIndex].items;
      if (items.includes(item)) {
        updated[catIndex] = { ...updated[catIndex], items: items.filter(i => i !== item) };
        if (updated[catIndex].items.length === 0) {
          updated.splice(catIndex, 1);
        }
      } else {
        updated[catIndex] = { ...updated[catIndex], items: [...items, item] };
      }
      updateField('amenities', updated);
    }
  };

  const isSelected = (category: HostelAmenity['category'], item: string) => {
    const cat = amenities.find(a => a.category === category);
    return cat?.items.includes(item) || false;
  };

  return (
    <div className="space-y-6">
      {amenityCategories.map((category) => (
        <Card key={category}>
          <CardContent className="p-4">
            <h4 className="font-semibold text-neutral-900 dark:text-white mb-3">{category}</h4>
            <div className="flex flex-wrap gap-2">
              {defaultAmenities[category].map((item) => (
                <button
                  key={item}
                  onClick={() => toggleAmenity(category, item)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    isSelected(category, item)
                      ? 'bg-primary-500 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const GalleryEditTab: React.FC<TabProps> = ({ hostel, updateField }) => {
  const gallery = hostel.gallery || [];
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState('');

  const uploadFileToStorage = async (file: File): Promise<string | null> => {
    try {
      const response = await fetch('/api/v1/uploads/request-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });
      
      if (!response.ok) throw new Error('Failed to get upload URL');
      
      const { uploadURL, objectPath } = await response.json();
      
      await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      
      return objectPath;
    } catch (error) {
      console.error('Upload error:', error);
      return null;
    }
  };

  const saveImageToDatabase = async (imageUrl: string, title: string, category: string) => {
    if (!hostel.hostelId) return null;
    
    try {
      const response = await fetch(`/api/v1/hostels/${hostel.hostelId}/gallery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category,
          imageUrl,
          thumbnailUrl: imageUrl,
        }),
      });
      
      if (!response.ok) throw new Error('Failed to save image');
      return await response.json();
    } catch (error) {
      console.error('Database save error:', error);
      return null;
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const validFiles = Array.from(files).filter(f => f.type === 'image/jpeg' || f.type === 'image/png');
    const newImages: HostelGalleryImage[] = [];

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      setUploadProgress(`Uploading ${i + 1} of ${validFiles.length}...`);
      
      const objectPath = await uploadFileToStorage(file);
      if (objectPath) {
        const savedImage = await saveImageToDatabase(objectPath, file.name.replace(/\.[^/.]+$/, ''), 'Exterior');
        if (savedImage) {
          newImages.push({
            id: savedImage.imageid,
            url: objectPath,
            title: savedImage.title || file.name.replace(/\.[^/.]+$/, ''),
            category: savedImage.category || 'Exterior',
          });
        }
      }
    }

    if (newImages.length > 0) {
      updateField('gallery', [...(hostel.gallery || []), ...newImages]);
    }
    
    setIsUploading(false);
    setUploadProgress('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addImage = () => {
    const newImage: HostelGalleryImage = {
      id: Date.now().toString(),
      url: '',
      title: '',
      category: 'Exterior',
    };
    updateField('gallery', [...gallery, newImage]);
  };

  const updateImage = (index: number, field: keyof HostelGalleryImage, value: string) => {
    const updated = [...gallery];
    updated[index] = { ...updated[index], [field]: value };
    updateField('gallery', updated);
  };

  const removeImage = async (index: number) => {
    const image = gallery[index];
    if (image.id && hostel.hostelId) {
      try {
        await fetch(`/api/v1/gallery/${image.id}`, { method: 'DELETE' });
      } catch (error) {
        console.error('Delete error:', error);
      }
    }
    updateField('gallery', gallery.filter((_, i) => i !== index));
  };

  const handleImageUploadForCard = async (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') return;

    setIsUploading(true);
    setUploadProgress('Uploading...');
    
    const objectPath = await uploadFileToStorage(file);
    if (objectPath) {
      updateImage(index, 'url', objectPath);
    }
    
    setIsUploading(false);
    setUploadProgress('');
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        onChange={handleFileUpload}
        className="hidden"
        disabled={isUploading}
      />
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-neutral-900 dark:text-white">Gallery Images</h3>
        <div className="flex gap-2">
          <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            {isUploading ? (
              <><Icons.Loader2 className="w-4 h-4 mr-1 animate-spin" /> {uploadProgress || 'Uploading...'}</>
            ) : (
              <><Icons.Upload className="w-4 h-4 mr-1" /> Upload Images</>
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={addImage} disabled={isUploading}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add URL
          </Button>
        </div>
      </div>

      <p className="text-xs text-neutral-500">Accepted formats: JPEG, PNG. Images are saved to cloud storage and database.</p>

      {gallery.length === 0 ? (
        <div className="text-center py-12 bg-neutral-50 dark:bg-neutral-800 rounded-xl border-2 border-dashed border-neutral-300 dark:border-neutral-600">
          <Icons.Image className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
          <p className="text-neutral-500 mb-4">No images added</p>
          <div className="flex justify-center gap-2">
            <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Icons.Upload className="w-4 h-4 mr-1" /> Upload Images
            </Button>
            <Button variant="outline" size="sm" onClick={addImage}>Add by URL</Button>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {gallery.map((image, idx) => (
            <Card key={image.id}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-sm text-neutral-500">Image {idx + 1}</span>
                  <button onClick={() => removeImage(idx)} className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded">
                    <Icons.Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {image.url && (
                  <div className="mb-3 rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-700">
                    <img src={image.url} alt={image.title || 'Preview'} className="w-full h-32 object-cover" />
                  </div>
                )}
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input type="text" value={image.url} onChange={(e) => updateImage(idx, 'url', e.target.value)} placeholder="Image URL" className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" />
                    <label className="cursor-pointer">
                      <input type="file" accept="image/jpeg,image/png" onChange={(e) => handleImageUploadForCard(idx, e)} className="hidden" />
                      <span className="inline-flex items-center px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-sm">
                        <Icons.Upload className="w-4 h-4" />
                      </span>
                    </label>
                  </div>
                  <input type="text" value={image.title} onChange={(e) => updateImage(idx, 'title', e.target.value)} placeholder="Image Title" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" />
                  <select value={image.category} onChange={(e) => updateImage(idx, 'category', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm">
                    <option value="Exterior">Exterior</option>
                    <option value="Interior">Interior</option>
                    <option value="Rooms">Rooms</option>
                    <option value="Common Areas">Common Areas</option>
                    <option value="Facilities">Facilities</option>
                    <option value="Events">Events</option>
                  </select>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

const NoticesEditTab: React.FC<TabProps> = ({ hostel, updateField }) => {
  const notices = hostel.notices || [];

  const addNotice = () => {
    const newNotice: HostelNotice = {
      id: Date.now().toString(),
      title: '',
      content: '',
      type: 'General',
      isPinned: false,
      publishDate: new Date().toISOString().split('T')[0],
    };
    updateField('notices', [...notices, newNotice]);
  };

  const updateNotice = (index: number, field: keyof HostelNotice, value: any) => {
    const updated = [...notices];
    updated[index] = { ...updated[index], [field]: value };
    updateField('notices', updated);
  };

  const removeNotice = (index: number) => {
    updateField('notices', notices.filter((_, i) => i !== index));
  };

  const handleImageUpload = (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') return;

    const reader = new FileReader();
    reader.onload = (e) => {
      updateNotice(index, 'imageUrl', e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (index: number) => {
    updateNotice(index, 'imageUrl', '');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-neutral-900 dark:text-white">Notices & Announcements</h3>
        <Button variant="outline" size="sm" onClick={addNotice}>
          <Icons.Plus className="w-4 h-4 mr-1" /> Add Notice
        </Button>
      </div>

      {notices.length === 0 ? (
        <div className="text-center py-12 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
          <Icons.Bell className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
          <p className="text-neutral-500">No notices added</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={addNotice}>Add First Notice</Button>
        </div>
      ) : (
        notices.map((notice, idx) => (
          <Card key={notice.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start mb-4">
                <span className="text-sm text-neutral-500">Notice {idx + 1}</span>
                <button onClick={() => removeNotice(idx)} className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded">
                  <Icons.Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-4">
                <input type="text" value={notice.title} onChange={(e) => updateNotice(idx, 'title', e.target.value)} placeholder="Notice Title" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                <textarea value={notice.content} onChange={(e) => updateNotice(idx, 'content', e.target.value)} placeholder="Notice content..." rows={3} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white resize-none" />
                
                <div>
                  <label className="text-xs text-neutral-500 mb-2 block">Attachment Image (JPEG, PNG)</label>
                  {notice.imageUrl ? (
                    <div className="relative rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-700">
                      <img src={notice.imageUrl} alt="Notice attachment" className="w-full h-40 object-cover" />
                      <div className="absolute top-2 right-2 flex gap-1">
                        <label className="cursor-pointer p-1.5 bg-white/90 dark:bg-neutral-800/90 rounded-lg hover:bg-white shadow-sm">
                          <input type="file" accept="image/jpeg,image/png" onChange={(e) => handleImageUpload(idx, e)} className="hidden" />
                          <Icons.Upload className="w-4 h-4 text-neutral-600 dark:text-neutral-400" />
                        </label>
                        <button onClick={() => removeImage(idx)} className="p-1.5 bg-white/90 dark:bg-neutral-800/90 rounded-lg hover:bg-white shadow-sm">
                          <Icons.Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex items-center justify-center gap-2 py-4 px-4 rounded-lg border-2 border-dashed border-neutral-300 dark:border-neutral-600 hover:border-primary-400 dark:hover:border-primary-500 bg-neutral-50 dark:bg-neutral-800 transition-colors">
                      <input type="file" accept="image/jpeg,image/png" onChange={(e) => handleImageUpload(idx, e)} className="hidden" />
                      <Icons.Upload className="w-5 h-5 text-neutral-400" />
                      <span className="text-sm text-neutral-500">Upload Image</span>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-neutral-500">Type</label>
                    <select value={notice.type} onChange={(e) => updateNotice(idx, 'type', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white">
                      <option value="General">General</option>
                      <option value="Important">Important</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-neutral-500">Publish Date</label>
                    <input type="date" value={notice.publishDate} onChange={(e) => updateNotice(idx, 'publishDate', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={notice.isPinned} onChange={(e) => updateNotice(idx, 'isPinned', e.target.checked)} className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">Pin this notice</span>
                </label>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};

export default HostelEditPage;
