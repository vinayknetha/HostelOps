import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput,
  PageHeader, Spinner, EmptyState, cn, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

interface Amenity {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface AmenityCategory {
  category: string;
  amenities: Amenity[];
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

// Category icon mapping
const categoryIcons: Record<string, React.ElementType> = {
  Room: Icons.Bed,
  Common: Icons.Users,
  Sports: Icons.Dumbbell,
  Food: Icons.Utensils,
  Security: Icons.Shield,
  Technology: Icons.Wifi,
  Health: Icons.HeartPulse,
  Services: Icons.Sparkles,
  Outdoor: Icons.TreePine,
};

// Category color mapping
const categoryColors: Record<string, { bg: string; text: string; border: string }> = {
  Room: { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-800' },
  Common: { bg: 'bg-purple-50 dark:bg-purple-900/20', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-200 dark:border-purple-800' },
  Sports: { bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-600 dark:text-green-400', border: 'border-green-200 dark:border-green-800' },
  Food: { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600 dark:text-orange-400', border: 'border-orange-200 dark:border-orange-800' },
  Security: { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600 dark:text-red-400', border: 'border-red-200 dark:border-red-800' },
  Technology: { bg: 'bg-cyan-50 dark:bg-cyan-900/20', text: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-200 dark:border-cyan-800' },
  Health: { bg: 'bg-pink-50 dark:bg-pink-900/20', text: 'text-pink-600 dark:text-pink-400', border: 'border-pink-200 dark:border-pink-800' },
  Services: { bg: 'bg-yellow-50 dark:bg-yellow-900/20', text: 'text-yellow-600 dark:text-yellow-400', border: 'border-yellow-200 dark:border-yellow-800' },
  Outdoor: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800' },
};

// Amenity Card Component
const AmenityCard: React.FC<{
  amenity: Amenity;
  category: string;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ amenity, category, onEdit, onDelete }) => {
  const colors = categoryColors[category] || categoryColors.Room;
  
  return (
    <motion.div
      variants={itemVariants}
      className={cn(
        'flex items-center justify-between p-3 rounded-lg border transition-all',
        colors.bg, colors.border,
        'hover:shadow-md'
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn('w-8 h-8 rounded-full flex items-center justify-center', colors.bg)}>
          <Icons.Check className={cn('w-4 h-4', colors.text)} />
        </div>
        <div>
          <p className="font-medium text-neutral-900 dark:text-neutral-100">{amenity.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
          title="Edit"
        >
          <Icons.Pencil className="w-4 h-4 text-neutral-500" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
          title="Delete"
        >
          <Icons.Trash2 className="w-4 h-4 text-red-500" />
        </button>
      </div>
    </motion.div>
  );
};

// Category Card Component
const CategoryCard: React.FC<{
  category: AmenityCategory;
  onEditAmenity: (amenity: Amenity, category: string) => void;
  onDeleteAmenity: (amenity: Amenity, category: string) => void;
}> = ({ category, onEditAmenity, onDeleteAmenity }) => {
  const IconComponent = categoryIcons[category.category] || Icons.Box;
  const colors = categoryColors[category.category] || categoryColors.Room;
  
  return (
    <Card className="overflow-hidden">
      <div className={cn('px-4 py-3 border-b', colors.bg, colors.border)}>
        <div className="flex items-center gap-2">
          <IconComponent className={cn('w-5 h-5', colors.text)} />
          <h3 className={cn('font-semibold', colors.text)}>{category.category}</h3>
          <span className={cn('ml-auto px-2 py-0.5 rounded-full text-xs font-medium', colors.bg, colors.text)}>
            {category.amenities.length} items
          </span>
        </div>
      </div>
      <CardContent className="p-4">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-2"
        >
          {category.amenities.map((amenity) => (
            <AmenityCard
              key={amenity.id}
              amenity={amenity}
              category={category.category}
              onEdit={() => onEditAmenity(amenity, category.category)}
              onDelete={() => onDeleteAmenity(amenity, category.category)}
            />
          ))}
        </motion.div>
      </CardContent>
    </Card>
  );
};

// Edit/Create Modal Component
const AmenityModal: React.FC<{
  amenity: Amenity | null;
  category: string;
  categories: string[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<Amenity> & { category: string }) => void;
  isCreating: boolean;
}> = ({ amenity, category, categories, isOpen, onClose, onSave, isCreating }) => {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    icon: '',
    category: category,
    displayOrder: 0,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (amenity) {
      setFormData({
        name: amenity.name,
        code: amenity.code,
        description: amenity.description || '',
        icon: amenity.icon || '',
        category: category,
        displayOrder: amenity.displayOrder,
        isActive: amenity.isActive,
      });
    } else {
      setFormData({
        name: '',
        code: '',
        description: '',
        icon: '',
        category: category || categories[0] || 'Room',
        displayOrder: 0,
        isActive: true,
      });
    }
  }, [amenity, category, categories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...formData,
        code: formData.code || formData.name.toUpperCase().replace(/\s+/g, '_'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
              {isCreating ? 'Add New Amenity' : 'Edit Amenity'}
            </h2>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-primary-500"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., Air Conditioning"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Code
            </label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., ROOM_AC"
            />
            <p className="text-xs text-neutral-500 mt-1">Leave empty to auto-generate from name</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Icon Name
            </label>
            <input
              type="text"
              value={formData.icon}
              onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., air-vent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-primary-500"
              rows={2}
              placeholder="Optional description"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="isActive" className="text-sm text-neutral-700 dark:text-neutral-300">
              Active
            </label>
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving} className="flex-1">
              {isCreating ? 'Create' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

// Delete Confirmation Modal
const DeleteModal: React.FC<{
  amenity: Amenity | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}> = ({ amenity, isOpen, onClose, onConfirm, isDeleting }) => {
  if (!isOpen || !amenity) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-sm w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <Icons.AlertTriangle className="w-6 h-6 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
            Delete Amenity
          </h3>
          <p className="text-neutral-600 dark:text-neutral-400 mb-6">
            Are you sure you want to delete <strong>{amenity.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirm} isLoading={isDeleting} className="flex-1">
              Delete
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// Main Page Component
const AmenitiesPage: React.FC = () => {
  const { accessToken } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [amenityData, setAmenityData] = useState<AmenityCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // Modal states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState<Amenity | null>(null);
  const [selectedAmenityCategory, setSelectedAmenityCategory] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch amenities
  const fetchAmenities = async () => {
    try {
      setLoading(true);
      const response = await authFetch('/api/v1/amenities', { accessToken });
      const data = await response.json();
      if (data.success) {
        setAmenityData(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch amenities:', error);
      toast.error('Failed to load amenities');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAmenities();
  }, [accessToken]);

  // Get all categories
  const categories = useMemo(() => {
    return amenityData.map(c => c.category);
  }, [amenityData]);

  // Filter amenities based on search and category
  const filteredData = useMemo(() => {
    return amenityData
      .filter(cat => selectedCategory === 'all' || cat.category === selectedCategory)
      .map(cat => ({
        ...cat,
        amenities: cat.amenities.filter(a =>
          a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.code.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      }))
      .filter(cat => cat.amenities.length > 0);
  }, [amenityData, searchQuery, selectedCategory]);

  // Total count
  const totalCount = useMemo(() => {
    return amenityData.reduce((sum, cat) => sum + cat.amenities.length, 0);
  }, [amenityData]);

  // Handlers
  const handleEdit = (amenity: Amenity, category: string) => {
    setSelectedAmenity(amenity);
    setSelectedAmenityCategory(category);
    setIsCreating(false);
    setEditModalOpen(true);
  };

  const handleDelete = (amenity: Amenity, category: string) => {
    setSelectedAmenity(amenity);
    setSelectedAmenityCategory(category);
    setDeleteModalOpen(true);
  };

  const handleCreate = () => {
    setSelectedAmenity(null);
    setSelectedAmenityCategory(selectedCategory !== 'all' ? selectedCategory : 'Room');
    setIsCreating(true);
    setEditModalOpen(true);
  };

  const handleSaveAmenity = async (data: Partial<Amenity> & { category: string }) => {
    try {
      const url = isCreating
        ? '/api/v1/amenities'
        : `/api/v1/amenities/${selectedAmenity?.id}`;
      
      const response = await authFetch(url, {
        accessToken,
        method: isCreating ? 'POST' : 'PUT',
        body: JSON.stringify(data),
      });
      
      const result = await response.json();
      if (result.success) {
        toast.success(isCreating ? 'Amenity created successfully' : 'Amenity updated successfully');
        setEditModalOpen(false);
        fetchAmenities();
      } else {
        toast.error(result.message || 'Failed to save amenity');
      }
    } catch (error) {
      console.error('Failed to save amenity:', error);
      toast.error('Failed to save amenity');
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedAmenity) return;
    
    setIsDeleting(true);
    try {
      const response = await authFetch(`/api/v1/amenities/${selectedAmenity.id}`, {
        accessToken,
        method: 'DELETE',
      });
      
      const result = await response.json();
      if (result.success) {
        toast.success('Amenity deleted successfully');
        setDeleteModalOpen(false);
        fetchAmenities();
      } else {
        toast.error(result.message || 'Failed to delete amenity');
      }
    } catch (error) {
      console.error('Failed to delete amenity:', error);
      toast.error('Failed to delete amenity');
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Spinner size="lg" />
          <p className="mt-4 text-neutral-500">Loading amenities...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Amenities"
        subtitle={`Manage ${totalCount} amenities across ${categories.length} categories`}
        actions={
          <Button
            variant="primary"
            leftIcon={<Icons.Plus className="w-4 h-4" />}
            onClick={handleCreate}
          >
            Add Amenity
          </Button>
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-4">
          {/* Search Row */}
          <div className="relative max-w-md">
            <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search amenities..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
          
          {/* Category Tabs Row */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setSelectedCategory('all')}
              className={cn(
                'px-4 py-2 rounded-full text-sm font-medium transition-all',
                selectedCategory === 'all'
                  ? 'bg-primary-600 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-600'
              )}
            >
              All
            </button>
            {categories.map((cat) => {
              const IconComponent = categoryIcons[cat] || Icons.Box;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all',
                    isSelected
                      ? 'bg-primary-600 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-600'
                  )}
                >
                  <IconComponent className="w-4 h-4" />
                  {cat}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Amenities Grid */}
      {filteredData.length === 0 ? (
        <EmptyState
          icon={<Icons.Sparkles className="w-12 h-12" />}
          title="No amenities found"
          description={searchQuery ? 'Try adjusting your search' : 'Get started by adding your first amenity'}
          action={
            <Button variant="primary" onClick={handleCreate}>
              Add First Amenity
            </Button>
          }
        />
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredData.map((category) => (
            <motion.div key={category.category} variants={itemVariants}>
              <CategoryCard
                category={category}
                onEditAmenity={handleEdit}
                onDeleteAmenity={handleDelete}
              />
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {editModalOpen && (
          <AmenityModal
            amenity={selectedAmenity}
            category={selectedAmenityCategory}
            categories={categories}
            isOpen={editModalOpen}
            onClose={() => setEditModalOpen(false)}
            onSave={handleSaveAmenity}
            isCreating={isCreating}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteModalOpen && (
          <DeleteModal
            amenity={selectedAmenity}
            isOpen={deleteModalOpen}
            onClose={() => setDeleteModalOpen(false)}
            onConfirm={handleConfirmDelete}
            isDeleting={isDeleting}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AmenitiesPage;
