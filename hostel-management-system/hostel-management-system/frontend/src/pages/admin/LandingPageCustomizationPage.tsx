import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Icons
} from '../../components/ui';
import toast from 'react-hot-toast';
import { authFetch } from '../../utils/authFetch';
import { RichTextEditor } from '../../components/ui/RichTextEditor';

// ---- Types ----
interface LandingPageConfig {
  branding?: {
    institutionName?: string;
    tagline?: string;
  };
  hero?: {
    banners?: Array<{ title: string; subtitle: string }>;
    ctaButtons?: { primary?: string; secondary?: string };
    badgeText?: string;
  };
  about?: {
    heading?: string;
    description?: string;
    stats?: Array<{ value: string; label: string }>;
  };
  facilities?: {
    heading?: string;
    description?: string;
    items?: Array<{ icon: string; title: string; description: string }>;
  };
  gallery?: {
    heading?: string;
    categories?: string[];
    items?: Array<{ title: string; category: string }>;
  };
  contact?: {
    heading?: string;
    contacts?: Array<{ type: string; name: string; designation?: string; email?: string; phone?: string; location?: string }>;
    mapEmbedUrl?: string;
    address?: string;
    mapsLink?: string;
  };
  footer?: {
    description?: string;
    quickLinks?: Array<{ label: string; url: string }>;
    legalLinks?: Array<{ label: string; url: string }>;
    copyrightText?: string;
  };
  bulkBooking?: {
    departments?: string[];
    eventTypes?: string[];
  };
  welcomeMessage?: {
    enabled?: boolean;
    title?: string;
    content?: string;
  };
  dineIn?: {
    heading?: string;
    subtitle?: string;
    aboutText?: string;
    timings?: Array<{ meal: string; open: string; close: string }>;
    messesByCampus?: Array<{ campus: string; messes: string[] }>;
    menuSlides?: Array<{ src: string; alt: string }>;
    messPricing?: Array<{ category: string; meal: string; cardHolder: string; perDay: string; guest: string }>;
  };
  visibility?: {
    hero?: boolean;
    about?: boolean;
    facilities?: boolean;
    dineIn?: boolean;
    hostels?: boolean;
    gallery?: boolean;
    contact?: boolean;
  };
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[+0-9()\-\s]{7,20}$/;
const isValidHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

// Default config matching the hardcoded landing page values
const DEFAULT_CONFIG: LandingPageConfig = {
  branding: {
    institutionName: 'NITC Hostels',
    tagline: 'Guest Management System',
  },
  hero: {
    banners: [
      { title: 'Welcome to NITC Hostels', subtitle: 'Your home away from home - Experience comfort and community' },
      { title: 'Modern Amenities', subtitle: 'State-of-the-art facilities for a comfortable stay' },
      { title: 'Guest Accommodation', subtitle: 'Premium rooms for visitors and faculty guests' },
    ],
    ctaButtons: { primary: 'Book Guest Room', secondary: 'Virtual Tour' },
    badgeText: 'Now accepting guest bookings',
  },
  about: {
    heading: 'Committed to Excellence in Student Living',
    description: 'National Institute of Technology Calicut provides world-class hostel accommodation for students, research scholars, and guests. Our hostels are designed to foster academic excellence while ensuring comfort and safety.',
    stats: [
      { value: '12+', label: 'Hostels' },
      { value: '5000+', label: 'Students' },
      { value: '50+', label: 'Guest Rooms' },
      { value: '24/7', label: 'Support' },
    ],
  },
  facilities: {
    heading: 'World-Class Facilities',
    description: 'Everything you need for a comfortable and productive stay',
    items: [
      { icon: '🛜', title: 'High-Speed WiFi', description: '24/7 internet connectivity throughout the campus' },
      { icon: '🍽️', title: 'Mess & Dining', description: 'Hygienic and nutritious meals served daily' },
      { icon: '🏃', title: 'Sports Complex', description: 'Indoor and outdoor sports facilities' },
      { icon: '📚', title: 'Reading Room', description: 'Quiet study spaces with extensive resources' },
      { icon: '🧺', title: 'Laundry Service', description: 'Convenient laundry facilities available' },
      { icon: '🏥', title: 'Medical Center', description: '24/7 medical assistance and first aid' },
      { icon: '🔒', title: 'Security', description: 'Round-the-clock security and CCTV surveillance' },
      { icon: '🚿', title: 'Hot Water', description: 'Solar-powered hot water supply' },
    ],
  },
  dineIn: {
    heading: 'Dine-In Facilities',
    subtitle: 'Hygienic, nutritious, and affordable meals served across 16 messes on campus',
    aboutText: '',
    timings: [
      { meal: 'Breakfast', open: '7:00 AM', close: '9:00 AM' },
      { meal: 'Lunch', open: '11:45 AM', close: '2:00 PM' },
      { meal: 'Evening Tea', open: '4:00 PM', close: '5:30 PM' },
      { meal: 'Dinner', open: '7:00 PM', close: '9:00 PM' },
    ],
    messesByCampus: [
      { campus: 'Central Campus', messes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'PG2'] },
      { campus: 'West Campus', messes: ['MBH1 Mess 1', 'MBH1 Mess 2', 'MBH2 Mess 1', 'MBH2 Mess 2'] },
      { campus: 'LH Campus', messes: ['LH1', 'MLH1', 'MLH2', 'MBA'] },
    ],
    menuSlides: [
      { src: '/images/mess-menu/page-01.jpg', alt: 'NITC Hostels Mess Menu Cover' },
      { src: '/images/mess-menu/page-02.jpg', alt: 'Mandatory Food Items' },
      { src: '/images/mess-menu/page-03.jpg', alt: 'Day 1 Menu' },
      { src: '/images/mess-menu/page-04.jpg', alt: 'Day 2 Menu' },
      { src: '/images/mess-menu/page-05.jpg', alt: 'Day 3 Menu' },
      { src: '/images/mess-menu/page-06.jpg', alt: 'Day 4 Menu' },
      { src: '/images/mess-menu/page-07.jpg', alt: 'Day 5 Menu' },
      { src: '/images/mess-menu/page-08.jpg', alt: 'Day 6 Menu' },
      { src: '/images/mess-menu/page-09.jpg', alt: 'Day 7 Menu' },
      { src: '/images/mess-menu/page-10.jpg', alt: 'Evening Tea & Snacks' },
    ],
    messPricing: [
      { category: 'Mess Card Holders', meal: 'Breakfast', cardHolder: '—', perDay: '—', guest: '₹ 75' },
      { category: 'Mess Card Holders', meal: 'Lunch', cardHolder: '—', perDay: '—', guest: '₹ 100' },
      { category: 'Mess Card Holders', meal: 'Dinner', cardHolder: '—', perDay: '—', guest: '₹ 100' },
      { category: 'Mess Card Holders', meal: 'Evening Tea', cardHolder: '—', perDay: '—', guest: '₹ 20' },
    ],
  },
  gallery: {
    heading: 'Explore Our Campus',
    categories: ['Building', 'Rooms', 'Dining', 'Events'],
    items: [
      { title: 'Main Building', category: 'Building' },
      { title: 'Single Room', category: 'Rooms' },
      { title: 'Mess Hall', category: 'Dining' },
      { title: 'Garden View', category: 'Building' },
      { title: 'Study Area', category: 'Rooms' },
      { title: 'Cultural Event', category: 'Events' },
    ],
  },
  contact: {
    heading: 'Contact Us',
    contacts: [
      { type: 'Hostel Office', name: 'Administrative Office', designation: 'Chief Warden Office', email: 'hostels@nitc.ac.in', phone: '+91-495-2286100', location: 'Main Building, Ground Floor' },
      { type: 'Warden', name: 'Dr. Rajesh Kumar', designation: 'Chief Warden', email: 'chiefwarden@nitc.ac.in', phone: '+91-495-2286101' },
      { type: 'Caretaker', name: 'Mr. Suresh Nair', designation: 'Senior Caretaker', phone: '+91-495-2286102', location: 'Mega Hostel' },
    ],
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1956.0291868194695!2d75.9327!3d11.3214!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ba644c949ad9c2f%3A0x11eaboratory!2sNIT%20Calicut%20Guest%20House!5e0!3m2!1sen!2sin!4v1704371234567!5m2!1sen!2sin&z=17',
    address: 'NIT Campus (P.O), Calicut, Kerala - 673 601',
    mapsLink: 'https://maps.app.goo.gl/yeigyjFajv5krRkj6',
  },
  footer: {
    description: 'Providing world-class accommodation and guest management services for the National Institute of Technology Calicut community.',
    quickLinks: [
      { label: 'Book a Room', url: '/newbooking' },
      { label: 'Check Availability', url: '/booking-status' },
      { label: 'Guest Portal', url: '/login' },
      { label: 'Staff Login', url: '/login' },
    ],
    legalLinks: [
      { label: 'Privacy Policy', url: '#' },
      { label: 'Terms of Service', url: '#' },
      { label: 'Cookie Policy', url: '#' },
    ],
    copyrightText: `\u00A9 ${new Date().getFullYear()} NITC Hostels. All rights reserved.`,
  },
  welcomeMessage: {
    enabled: false,
    title: 'Welcome!',
    content: '',
  },
  visibility: {
    hero: true,
    about: true,
    facilities: true,
    dineIn: true,
    hostels: true,
    gallery: true,
    contact: true,
  },
};

/** Deep merge: fill in any missing keys from defaults into saved config */
function mergeWithDefaults(saved: LandingPageConfig | null): LandingPageConfig {
  if (!saved || Object.keys(saved).length === 0) return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  const result: any = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  for (const key of Object.keys(saved) as (keyof LandingPageConfig)[]) {
    const val = saved[key];
    if (val === undefined || val === null) continue;
    if (typeof val === 'object' && !Array.isArray(val) && result[key] && typeof result[key] === 'object') {
      result[key] = { ...result[key], ...val };
    } else {
      result[key] = val;
    }
  }
  return result;
}

type TabKey = 'branding' | 'hero' | 'about' | 'facilities' | 'dineIn' | 'gallery' | 'contact' | 'footer' | 'welcome' | 'visibility';

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'branding', label: 'Branding', icon: <Icons.Palette className="w-4 h-4" /> },
  { key: 'hero', label: 'Hero Banners', icon: <Icons.Image className="w-4 h-4" /> },
  { key: 'about', label: 'About', icon: <Icons.Info className="w-4 h-4" /> },
  { key: 'facilities', label: 'Facilities', icon: <Icons.Sparkles className="w-4 h-4" /> },
  { key: 'dineIn', label: 'Dine-In', icon: <Icons.Coffee className="w-4 h-4" /> },
  { key: 'gallery', label: 'Gallery', icon: <Icons.Image className="w-4 h-4" /> },
  { key: 'contact', label: 'Contact', icon: <Icons.Phone className="w-4 h-4" /> },
  { key: 'footer', label: 'Footer', icon: <Icons.PanelBottom className="w-4 h-4" /> },
  { key: 'welcome', label: 'Welcome Message', icon: <Icons.MessageSquare className="w-4 h-4" /> },
  { key: 'visibility', label: 'Visibility', icon: <Icons.Eye className="w-4 h-4" /> },
];

// ---- Validation ----
function getTabWarnings(config: LandingPageConfig): Record<TabKey, string[]> {
  const w: Record<TabKey, string[]> = {
    branding: [], hero: [], about: [], facilities: [], dineIn: [],
    gallery: [], contact: [], footer: [], welcome: [], visibility: [],
  };

  // Branding
  if (!config.branding?.institutionName?.trim()) {
    w.branding.push('Institution name is required');
  }

  // Hero
  const banners = config.hero?.banners || [];
  if (banners.length === 0) {
    w.hero.push('At least one banner is required');
  }
  banners.forEach((b, i) => {
    if (!b.title?.trim()) w.hero.push(`Banner ${i + 1} is missing a title`);
  });

  // About
  if (!config.about?.heading?.trim()) {
    w.about.push('About heading is required');
  }
  (config.about?.stats || []).forEach((s, i) => {
    if (!s.value?.trim()) w.about.push(`Stat ${i + 1} is missing a value`);
    if (!s.label?.trim()) w.about.push(`Stat ${i + 1} is missing a label`);
  });

  // Facilities
  (config.facilities?.items || []).forEach((item, i) => {
    if (!item.title?.trim()) w.facilities.push(`Facility ${i + 1} is missing a title`);
  });

  // Gallery
  (config.gallery?.items || []).forEach((item, i) => {
    if (!item.title?.trim()) w.gallery.push(`Gallery item ${i + 1} is missing a title`);
    if (!item.category?.trim()) w.gallery.push(`Gallery item ${i + 1} is missing a category`);
  });

  // Contact
  const contacts = config.contact?.contacts || [];
  contacts.forEach((c, i) => {
    const hasAnyField = c.type?.trim() || c.name?.trim() || c.email?.trim() || c.phone?.trim() || c.location?.trim();
    if (!hasAnyField) return;
    if (!c.type?.trim()) w.contact.push(`Contact ${i + 1} is missing a type`);
    if (!c.name?.trim()) w.contact.push(`Contact ${i + 1} is missing a name`);
    if (c.email?.trim() && !emailRegex.test(c.email.trim())) {
      w.contact.push(`Contact ${i + 1} has an invalid email`);
    }
    if (c.phone?.trim() && !phoneRegex.test(c.phone.trim())) {
      w.contact.push(`Contact ${i + 1} has an invalid phone number`);
    }
  });
  const mapEmbedUrl = config.contact?.mapEmbedUrl?.trim();
  if (mapEmbedUrl && !isValidHttpUrl(mapEmbedUrl)) {
    w.contact.push('Map embed URL must be a valid http/https URL');
  }
  const mapsLink = config.contact?.mapsLink?.trim();
  if (mapsLink && !isValidHttpUrl(mapsLink)) {
    w.contact.push('Google Maps link must be a valid http/https URL');
  }

  // Footer
  const allFooterLinks = [
    ...(config.footer?.quickLinks || []),
    ...(config.footer?.legalLinks || []),
  ];
  allFooterLinks.forEach((link, i) => {
    const hasLabel = link.label?.trim();
    const urlVal = link.url?.trim() || '';
    const hasUrl = !!urlVal;
    if (hasLabel && !hasUrl) {
      w.footer.push(`Footer link "${link.label}" has no URL`);
    }
    if (hasUrl && !hasLabel) {
      w.footer.push(`Footer link #${i + 1} has a URL but no label`);
    }
    if (hasUrl) {
      const isRelativePath = urlVal.startsWith('/') || urlVal.startsWith('#');
      if (!isRelativePath && !isValidHttpUrl(urlVal)) {
        w.footer.push(`Footer link "${link.label || i + 1}" has an invalid URL`);
      }
    }
  });

  // Welcome
  if (config.welcomeMessage?.enabled) {
    if (!config.welcomeMessage.title?.trim()) w.welcome.push('Welcome message is enabled but has no title');
    if (!config.welcomeMessage.content?.trim()) w.welcome.push('Welcome message is enabled but has no content');
  }

  return w;
}

// ---- Helpers ----
function compressImage(file: File, maxWidth: number, maxHeight: number, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL(file.type || 'image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadImage(section: string, slotKey: string, imageData: string, title?: string): Promise<string | null> {
  try {
    const res = await authFetch('/api/v1/config/landing-page/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section, slotKey, imageData, title }),
    });
    const json = await res.json();
    if (json.success) return json.data.dataUrl;
    throw new Error(json.message);
  } catch (err: any) {
    toast.error(`Image upload failed: ${err.message}`);
    return null;
  }
}

async function deleteImage(section: string, slotKey: string) {
  try {
    await authFetch(`/api/v1/config/landing-page/image/${section}/${slotKey}`, { method: 'DELETE' });
  } catch { /* ignore */ }
}

// ---- Image Upload Component ----
const ImageUpload: React.FC<{
  label: string;
  currentUrl?: string;
  section: string;
  slotKey: string;
  maxWidth?: number;
  maxHeight?: number;
  onUploaded: (url: string) => void;
  onRemoved: () => void;
}> = ({ label, currentUrl, section, slotKey, maxWidth = 1920, maxHeight = 1080, onUploaded, onRemoved }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid image type. Use JPG, PNG, WebP, GIF, or SVG.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be 5MB or less');
      return;
    }

    setUploading(true);
    try {
      const compressed = await compressImage(file, maxWidth, maxHeight);
      const url = await uploadImage(section, slotKey, compressed, label);
      if (url) {
        onUploaded(url);
        toast.success(`${label} uploaded`);
      }
    } catch (err: any) {
      toast.error(`Failed to process image: ${err.message}`);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    setUploading(true);
    try {
      await deleteImage(section, slotKey);
      onRemoved();
      toast.success(`${label} removed`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{label}</label>
      {currentUrl && !uploading ? (
        <div className="relative group rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700">
          <img src={currentUrl} alt={label} className="w-full h-40 object-cover" />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>Replace</Button>
            <Button size="sm" variant="danger" onClick={handleRemove}>Remove</Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => !uploading && fileRef.current?.click()}
          className="w-full h-40 border-2 border-dashed border-neutral-300 dark:border-neutral-600 rounded-xl flex flex-col items-center justify-center gap-2 hover:border-blue-500 transition-colors text-neutral-500"
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Spinner size="sm" />
              <span className="text-sm">Uploading...</span>
            </div>
          ) : (
            <>
              <Icons.Upload className="w-6 h-6" />
              <span className="text-sm">Click to upload</span>
            </>
          )}
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
};

// ---- Tab Content Components ----
const BrandingTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => (
  <div className="space-y-6">
    <div>
      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Institution Name</label>
      <input
        type="text"
        className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
        value={config.branding?.institutionName || ''}
        onChange={e => onChange({ ...config, branding: { ...config.branding, institutionName: e.target.value } })}
        placeholder="NITC Hostels"
      />
    </div>
    <div>
      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Tagline</label>
      <input
        type="text"
        className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
        value={config.branding?.tagline || ''}
        onChange={e => onChange({ ...config, branding: { ...config.branding, tagline: e.target.value } })}
        placeholder="Guest Management System"
      />
    </div>
    <ImageUpload
      label="Logo"
      currentUrl={images['branding/logo']}
      section="branding"
      slotKey="logo"
      maxWidth={400}
      maxHeight={400}
      onUploaded={url => onImageChange('branding/logo', url)}
      onRemoved={() => onImageChange('branding/logo', null)}
    />
  </div>
);

const HeroBannersTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => {
  const banners = config.hero?.banners || [
    { title: 'Welcome to NITC Hostels', subtitle: 'Your home away from home' },
    { title: 'Modern Amenities', subtitle: 'State-of-the-art facilities' },
    { title: 'Guest Accommodation', subtitle: 'Premium rooms for visitors' },
  ];

  const updateBanner = (idx: number, field: string, value: string) => {
    const updated = [...banners];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange({ ...config, hero: { ...config.hero, banners: updated } });
  };

  const addBanner = () => {
    if (banners.length >= 5) return;
    onChange({ ...config, hero: { ...config.hero, banners: [...banners, { title: '', subtitle: '' }] } });
  };

  const removeBanner = (idx: number) => {
    const updated = banners.filter((_, i) => i !== idx);
    onChange({ ...config, hero: { ...config.hero, banners: updated } });
    deleteImage('hero', `banner_${idx}`);
    onImageChange(`hero/banner_${idx}`, null);
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Badge Text</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.hero?.badgeText || ''}
          onChange={e => onChange({ ...config, hero: { ...config.hero, badgeText: e.target.value } })}
          placeholder="Now accepting guest bookings"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Primary CTA Button</label>
          <input
            type="text"
            className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
            value={config.hero?.ctaButtons?.primary || ''}
            onChange={e => onChange({ ...config, hero: { ...config.hero, ctaButtons: { ...config.hero?.ctaButtons, primary: e.target.value } } })}
            placeholder="Book Guest Room"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Secondary CTA Button</label>
          <input
            type="text"
            className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
            value={config.hero?.ctaButtons?.secondary || ''}
            onChange={e => onChange({ ...config, hero: { ...config.hero, ctaButtons: { ...config.hero?.ctaButtons, secondary: e.target.value } } })}
            placeholder="Virtual Tour"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Banner Slides ({banners.length}/5)</h3>
          {banners.length < 5 && (
            <Button size="sm" variant="secondary" onClick={addBanner}>
              <Icons.Plus className="w-4 h-4 mr-1" /> Add Slide
            </Button>
          )}
        </div>
        {banners.map((banner, idx) => (
          <Card key={idx}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Slide {idx + 1}</span>
                {banners.length > 1 && (
                  <button onClick={() => removeBanner(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
                )}
              </div>
              <ImageUpload
                label={`Banner Image ${idx + 1}`}
                currentUrl={images[`hero/banner_${idx}`]}
                section="hero"
                slotKey={`banner_${idx}`}
                onUploaded={url => onImageChange(`hero/banner_${idx}`, url)}
                onRemoved={() => onImageChange(`hero/banner_${idx}`, null)}
              />
              <input
                type="text"
                className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                value={banner.title}
                onChange={e => updateBanner(idx, 'title', e.target.value)}
                placeholder="Banner title"
              />
              <input
                type="text"
                className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                value={banner.subtitle}
                onChange={e => updateBanner(idx, 'subtitle', e.target.value)}
                placeholder="Banner subtitle"
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

const AboutTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => {
  const stats = config.about?.stats || [
    { value: '12+', label: 'Hostels' },
    { value: '5000+', label: 'Students' },
    { value: '50+', label: 'Guest Rooms' },
    { value: '24/7', label: 'Support' },
  ];

  const updateStat = (idx: number, field: 'value' | 'label', val: string) => {
    const updated = [...stats];
    updated[idx] = { ...updated[idx], [field]: val };
    onChange({ ...config, about: { ...config.about, stats: updated } });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Section Heading</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.about?.heading || ''}
          onChange={e => onChange({ ...config, about: { ...config.about, heading: e.target.value } })}
          placeholder="Committed to Excellence in Student Living"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Description</label>
        <textarea
          rows={4}
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.about?.description || ''}
          onChange={e => onChange({ ...config, about: { ...config.about, description: e.target.value } })}
          placeholder="National Institute of Technology Calicut provides..."
        />
      </div>
      <ImageUpload
        label="About Section Image"
        currentUrl={images['about/main']}
        section="about"
        slotKey="main"
        maxWidth={800}
        maxHeight={600}
        onUploaded={url => onImageChange('about/main', url)}
        onRemoved={() => onImageChange('about/main', null)}
      />
      <div>
        <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 mb-3">Statistics Cards</h3>
        <div className="grid grid-cols-2 gap-4">
          {stats.map((stat, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                className="w-24 px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-center font-bold"
                value={stat.value}
                onChange={e => updateStat(idx, 'value', e.target.value)}
                placeholder="12+"
              />
              <input
                type="text"
                className="flex-1 px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                value={stat.label}
                onChange={e => updateStat(idx, 'label', e.target.value)}
                placeholder="Hostels"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const FacilitiesTab: React.FC<{
  config: LandingPageConfig;
  onChange: (c: LandingPageConfig) => void;
}> = ({ config, onChange }) => {
  const items = config.facilities?.items || [
    { icon: '🛜', title: 'High-Speed WiFi', description: '24/7 internet connectivity' },
    { icon: '🍽️', title: 'Mess & Dining', description: 'Hygienic meals served daily' },
    { icon: '🏃', title: 'Sports Complex', description: 'Indoor and outdoor facilities' },
    { icon: '📚', title: 'Reading Room', description: 'Quiet study spaces' },
    { icon: '🧺', title: 'Laundry Service', description: 'Convenient laundry facilities' },
    { icon: '🏥', title: 'Medical Center', description: '24/7 medical assistance' },
    { icon: '🔒', title: 'Security', description: 'Round-the-clock surveillance' },
    { icon: '🚿', title: 'Hot Water', description: 'Solar-powered hot water' },
  ];

  const updateItem = (idx: number, field: string, value: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange({ ...config, facilities: { ...config.facilities, items: updated } });
  };

  const addItem = () => {
    onChange({ ...config, facilities: { ...config.facilities, items: [...items, { icon: '✨', title: '', description: '' }] } });
  };

  const removeItem = (idx: number) => {
    onChange({ ...config, facilities: { ...config.facilities, items: items.filter((_, i) => i !== idx) } });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Section Heading</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.facilities?.heading || ''}
          onChange={e => onChange({ ...config, facilities: { ...config.facilities, heading: e.target.value } })}
          placeholder="World-Class Facilities"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Description</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.facilities?.description || ''}
          onChange={e => onChange({ ...config, facilities: { ...config.facilities, description: e.target.value } })}
          placeholder="Everything you need for a comfortable stay"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Facility Cards</h3>
          <Button size="sm" variant="secondary" onClick={addItem}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
        {items.map((item, idx) => (
          <div key={idx} className="flex gap-2 items-start p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl">
            <input
              type="text"
              className="w-14 px-2 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-center text-xl"
              value={item.icon}
              onChange={e => updateItem(idx, 'icon', e.target.value)}
              title="Emoji icon"
            />
            <div className="flex-1 space-y-1">
              <input
                type="text"
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                value={item.title}
                onChange={e => updateItem(idx, 'title', e.target.value)}
                placeholder="Facility title"
              />
              <input
                type="text"
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                value={item.description}
                onChange={e => updateItem(idx, 'description', e.target.value)}
                placeholder="Brief description"
              />
            </div>
            <button onClick={() => removeItem(idx)} className="p-2 text-red-500 hover:text-red-700">
              <Icons.Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const GalleryTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => {
  const categories = config.gallery?.categories || ['Building', 'Rooms', 'Dining', 'Events'];
  const items = config.gallery?.items || [
    { title: 'Main Building', category: 'Building' },
    { title: 'Single Room', category: 'Rooms' },
    { title: 'Mess Hall', category: 'Dining' },
    { title: 'Garden View', category: 'Building' },
    { title: 'Study Area', category: 'Rooms' },
    { title: 'Cultural Event', category: 'Events' },
  ];

  const updateItem = (idx: number, field: string, value: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange({ ...config, gallery: { ...config.gallery, items: updated, categories } });
  };

  const addItem = () => {
    onChange({ ...config, gallery: { ...config.gallery, items: [...items, { title: '', category: categories[0] || '' }], categories } });
  };

  const removeItem = (idx: number) => {
    const updated = items.filter((_, i) => i !== idx);
    onChange({ ...config, gallery: { ...config.gallery, items: updated, categories } });
    deleteImage('gallery', `gallery_${idx}`);
    onImageChange(`gallery/gallery_${idx}`, null);
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Section Heading</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.gallery?.heading || ''}
          onChange={e => onChange({ ...config, gallery: { ...config.gallery, heading: e.target.value, categories, items } })}
          placeholder="Explore Our Campus"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Categories (comma-separated)</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={categories.join(', ')}
          onChange={e => {
            const cats = e.target.value.split(',').map(c => c.trim()).filter(Boolean);
            onChange({ ...config, gallery: { ...config.gallery, categories: cats, items } });
          }}
          placeholder="Building, Rooms, Dining, Events"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Gallery Images</h3>
          <Button size="sm" variant="secondary" onClick={addItem}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
        {items.map((item, idx) => (
          <Card key={idx}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Image {idx + 1}</span>
                <button onClick={() => removeItem(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
              </div>
              <ImageUpload
                label={`Gallery Image ${idx + 1}`}
                currentUrl={images[`gallery/gallery_${idx}`]}
                section="gallery"
                slotKey={`gallery_${idx}`}
                maxWidth={800}
                maxHeight={600}
                onUploaded={url => onImageChange(`gallery/gallery_${idx}`, url)}
                onRemoved={() => onImageChange(`gallery/gallery_${idx}`, null)}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  value={item.title}
                  onChange={e => updateItem(idx, 'title', e.target.value)}
                  placeholder="Image title"
                />
                <select
                  className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  value={item.category}
                  onChange={e => updateItem(idx, 'category', e.target.value)}
                >
                  {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

const ContactTab: React.FC<{
  config: LandingPageConfig;
  onChange: (c: LandingPageConfig) => void;
}> = ({ config, onChange }) => {
  const contacts = config.contact?.contacts || [
    { type: 'Hostel Office', name: 'Administrative Office', designation: 'Chief Warden Office', email: 'hostels@nitc.ac.in', phone: '+91-495-2286100', location: 'Main Building' },
    { type: 'Warden', name: 'Dr. Rajesh Kumar', designation: 'Chief Warden', email: 'chiefwarden@nitc.ac.in', phone: '+91-495-2286101' },
    { type: 'Caretaker', name: 'Mr. Suresh Nair', designation: 'Senior Caretaker', phone: '+91-495-2286102', location: 'Mega Hostel' },
  ];

  const updateContact = (idx: number, field: string, value: string) => {
    const updated = [...contacts];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange({ ...config, contact: { ...config.contact, contacts: updated } });
  };

  const addContact = () => {
    onChange({ ...config, contact: { ...config.contact, contacts: [...contacts, { type: '', name: '' }] } });
  };

  const removeContact = (idx: number) => {
    onChange({ ...config, contact: { ...config.contact, contacts: contacts.filter((_, i) => i !== idx) } });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Map Embed URL</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
          value={config.contact?.mapEmbedUrl || ''}
          onChange={e => onChange({ ...config, contact: { ...config.contact, mapEmbedUrl: e.target.value } })}
          placeholder="https://www.google.com/maps/embed?..."
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Address</label>
          <input
            type="text"
            className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
            value={config.contact?.address || ''}
            onChange={e => onChange({ ...config, contact: { ...config.contact, address: e.target.value } })}
            placeholder="NIT Campus (P.O), Calicut, Kerala"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Google Maps Link</label>
          <input
            type="text"
            className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
            value={config.contact?.mapsLink || ''}
            onChange={e => onChange({ ...config, contact: { ...config.contact, mapsLink: e.target.value } })}
            placeholder="https://maps.app.goo.gl/..."
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Contact Cards</h3>
          <Button size="sm" variant="secondary" onClick={addContact}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
        {contacts.map((c, idx) => (
          <Card key={idx}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Contact {idx + 1}</span>
                <button onClick={() => removeContact(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.type} onChange={e => updateContact(idx, 'type', e.target.value)} placeholder="Type (e.g. Warden)" />
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.name} onChange={e => updateContact(idx, 'name', e.target.value)} placeholder="Name" />
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.designation || ''} onChange={e => updateContact(idx, 'designation', e.target.value)} placeholder="Designation" />
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.email || ''} onChange={e => updateContact(idx, 'email', e.target.value)} placeholder="Email" />
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.phone || ''} onChange={e => updateContact(idx, 'phone', e.target.value)} placeholder="Phone" />
                <input className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm" value={c.location || ''} onChange={e => updateContact(idx, 'location', e.target.value)} placeholder="Location" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

const FooterTab: React.FC<{
  config: LandingPageConfig;
  onChange: (c: LandingPageConfig) => void;
}> = ({ config, onChange }) => {
  const quickLinks = config.footer?.quickLinks || [
    { label: 'Book a Room', url: '#' },
    { label: 'Check Availability', url: '#' },
    { label: 'Guest Portal', url: '#' },
    { label: 'Staff Login', url: '#' },
  ];
  const legalLinks = config.footer?.legalLinks || [
    { label: 'Privacy Policy', url: '#' },
    { label: 'Terms of Service', url: '#' },
    { label: 'Cookie Policy', url: '#' },
  ];

  const updateLink = (listKey: 'quickLinks' | 'legalLinks', idx: number, field: 'label' | 'url', value: string) => {
    const list = listKey === 'quickLinks' ? [...quickLinks] : [...legalLinks];
    list[idx] = { ...list[idx], [field]: value };
    onChange({ ...config, footer: { ...config.footer, [listKey]: list } });
  };

  const addLink = (listKey: 'quickLinks' | 'legalLinks') => {
    const list = listKey === 'quickLinks' ? [...quickLinks, { label: '', url: '#' }] : [...legalLinks, { label: '', url: '#' }];
    onChange({ ...config, footer: { ...config.footer, [listKey]: list } });
  };

  const removeLink = (listKey: 'quickLinks' | 'legalLinks', idx: number) => {
    const list = (listKey === 'quickLinks' ? quickLinks : legalLinks).filter((_, i) => i !== idx);
    onChange({ ...config, footer: { ...config.footer, [listKey]: list } });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Footer Description</label>
        <textarea
          rows={3}
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.footer?.description || ''}
          onChange={e => onChange({ ...config, footer: { ...config.footer, description: e.target.value } })}
          placeholder="Providing world-class accommodation..."
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Copyright Text</label>
        <input
          type="text"
          className="w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
          value={config.footer?.copyrightText || ''}
          onChange={e => onChange({ ...config, footer: { ...config.footer, copyrightText: e.target.value } })}
          placeholder="© 2024 NITC Hostels. All rights reserved."
        />
      </div>

      {(['quickLinks', 'legalLinks'] as const).map(listKey => {
        const list = listKey === 'quickLinks' ? quickLinks : legalLinks;
        const title = listKey === 'quickLinks' ? 'Quick Links' : 'Legal Links';
        return (
          <div key={listKey}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{title}</h3>
              <Button size="sm" variant="secondary" onClick={() => addLink(listKey)}>
                <Icons.Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
            {list.map((link, idx) => (
              <div key={idx} className="flex gap-2 mb-2 items-center">
                <input
                  className="flex-1 px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  value={link.label}
                  onChange={e => updateLink(listKey, idx, 'label', e.target.value)}
                  placeholder="Link label"
                />
                <input
                  className="flex-1 px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  value={link.url}
                  onChange={e => updateLink(listKey, idx, 'url', e.target.value)}
                  placeholder="URL"
                />
                <button onClick={() => removeLink(listKey, idx)} className="p-1 text-red-500 hover:text-red-700">
                  <Icons.Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
};

const WelcomeMessageTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => {
  const wm = config.welcomeMessage || { enabled: false, title: '', content: '' };

  const update = (patch: Partial<NonNullable<LandingPageConfig['welcomeMessage']>>) => {
    onChange({ ...config, welcomeMessage: { ...wm, ...patch } });
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Configure a welcome message modal that appears when visitors first land on the page. It shows once per browser session.
      </p>

      {/* Enable toggle */}
      <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl">
        <div>
          <span className="font-medium text-neutral-800 dark:text-neutral-200">Enable Welcome Message</span>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Show modal popup when visitors land on the page</p>
        </div>
        <button
          onClick={() => update({ enabled: !wm.enabled })}
          className={`relative w-12 h-6 rounded-full transition-colors ${
            wm.enabled ? 'bg-green-500' : 'bg-neutral-300 dark:bg-neutral-600'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
              wm.enabled ? 'translate-x-6' : ''
            }`}
          />
        </button>
      </div>

      {/* Title */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Title</label>
        <input
          className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
          value={wm.title || ''}
          onChange={e => update({ title: e.target.value })}
          placeholder="Welcome!"
        />
      </div>

      {/* Content */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Content</label>
        <RichTextEditor
          value={wm.content || ''}
          onChange={(value) => update({ content: value })}
          placeholder="Enter your welcome message here..."
          minHeight="150px"
        />
      </div>

      {/* Photo upload */}
      <ImageUpload
        label="Chairman / Author Photo"
        currentUrl={images['welcome/photo']}
        section="welcome"
        slotKey="photo"
        maxWidth={400}
        maxHeight={400}
        onUploaded={url => onImageChange('welcome/photo', url)}
        onRemoved={() => onImageChange('welcome/photo', null)}
      />

      {/* Live preview */}
      <div>
        <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 mb-3">Preview</h3>
        <div className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden">
          <div className="bg-black/60 p-6 flex items-center justify-center">
            <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-xl w-full ${images['welcome/photo'] ? 'p-5' : 'px-5 pt-7 pb-5'}`}>
              {images['welcome/photo'] ? (
                <div className="flex flex-row gap-5 items-center">
                  <div className="flex-shrink-0">
                    <div className="w-24 h-24 rounded-xl overflow-hidden ring-4 ring-amber-400/30">
                      <img src={images['welcome/photo']} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    {wm.title && (
                      <h4 className="text-base font-bold text-slate-900 dark:text-white mb-2">{wm.title}</h4>
                    )}
                    {wm.content && (
                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4 prose prose-xs dark:prose-invert max-w-none text-xs" dangerouslySetInnerHTML={{ __html: wm.content }} />
                    )}
                    <div className="mt-3">
                      <span className="px-5 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold rounded-lg">
                        Got it
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex justify-center mb-4">
                    <div className="w-10 h-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400" />
                  </div>
                  {wm.title && (
                    <h4 className="text-lg font-bold text-slate-900 dark:text-white text-center mb-3">{wm.title}</h4>
                  )}
                  {wm.content && (
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed text-center line-clamp-6 prose prose-xs dark:prose-invert max-w-none text-sm" dangerouslySetInnerHTML={{ __html: wm.content }} />
                  )}
                  <div className="mt-4 flex justify-center">
                    <span className="px-6 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold rounded-lg">
                      Got it
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Dine-In Tab ----
const DineInTab: React.FC<{
  config: LandingPageConfig;
  images: Record<string, string>;
  onChange: (c: LandingPageConfig) => void;
  onImageChange: (key: string, url: string | null) => void;
}> = ({ config, images, onChange, onImageChange }) => {
  const dineIn = config.dineIn || {};
  const timings = dineIn.timings || DEFAULT_CONFIG.dineIn!.timings!;
  const messesByCampus = dineIn.messesByCampus || DEFAULT_CONFIG.dineIn!.messesByCampus!;
  const menuSlides = dineIn.menuSlides || DEFAULT_CONFIG.dineIn!.menuSlides!;
  const messPricing = dineIn.messPricing || DEFAULT_CONFIG.dineIn!.messPricing!;

  const update = (patch: Partial<NonNullable<LandingPageConfig['dineIn']>>) => {
    onChange({ ...config, dineIn: { ...dineIn, ...patch } });
  };

  const updateTiming = (idx: number, field: string, value: string) => {
    const updated = [...timings];
    updated[idx] = { ...updated[idx], [field]: value };
    update({ timings: updated });
  };

  const addTiming = () => update({ timings: [...timings, { meal: '', open: '', close: '' }] });
  const removeTiming = (idx: number) => update({ timings: timings.filter((_, i) => i !== idx) });

  const updateCampus = (idx: number, field: string, value: string) => {
    const updated = [...messesByCampus];
    if (field === 'campus') {
      updated[idx] = { ...updated[idx], campus: value };
    } else {
      updated[idx] = { ...updated[idx], messes: value.split(',').map(m => m.trim()).filter(Boolean) };
    }
    update({ messesByCampus: updated });
  };

  const addCampus = () => update({ messesByCampus: [...messesByCampus, { campus: '', messes: [] }] });
  const removeCampus = (idx: number) => update({ messesByCampus: messesByCampus.filter((_, i) => i !== idx) });

  const updatePricing = (idx: number, field: string, value: string) => {
    const updated = [...messPricing];
    updated[idx] = { ...updated[idx], [field]: value };
    update({ messPricing: updated });
  };
  const addPricing = () => update({ messPricing: [...messPricing, { category: '', meal: '', cardHolder: '', perDay: '', guest: '' }] });
  const removePricing = (idx: number) => update({ messPricing: messPricing.filter((_: any, i: number) => i !== idx) });

  const inputCls = "w-full px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white";
  const smInputCls = "w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm";

  return (
    <div className="space-y-8">
      {/* Header & About */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">Section Content</h3>
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Section Heading</label>
          <input type="text" className={inputCls} value={dineIn.heading || ''} onChange={e => update({ heading: e.target.value })} placeholder="Dine-In Facilities" />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Subtitle</label>
          <input type="text" className={inputCls} value={dineIn.subtitle || ''} onChange={e => update({ subtitle: e.target.value })} placeholder="Hygienic, nutritious, and affordable meals..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">About the Messes (HTML supported)</label>
          <textarea
            className={`${inputCls} min-h-[150px]`}
            value={dineIn.aboutText || ''}
            onChange={e => update({ aboutText: e.target.value })}
            placeholder="The Hostels Department operates a well-structured mess system..."
          />
        </div>
      </div>

      {/* Mess Timings */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">Mess Timings</h3>
          <Button size="sm" variant="secondary" onClick={addTiming}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
        {timings.map((t, idx) => (
          <div key={idx} className="flex gap-2 items-center p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl">
            <input type="text" className={`${smInputCls} flex-1`} value={t.meal} onChange={e => updateTiming(idx, 'meal', e.target.value)} placeholder="Meal name" />
            <input type="text" className={`${smInputCls} w-32`} value={t.open} onChange={e => updateTiming(idx, 'open', e.target.value)} placeholder="Opening" />
            <input type="text" className={`${smInputCls} w-32`} value={t.close} onChange={e => updateTiming(idx, 'close', e.target.value)} placeholder="Closing" />
            <button onClick={() => removeTiming(idx)} className="p-2 text-red-500 hover:text-red-700"><Icons.Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
      </div>

      {/* Messes by Campus */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">Messes by Campus</h3>
          <Button size="sm" variant="secondary" onClick={addCampus}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add Campus
          </Button>
        </div>
        {messesByCampus.map((group, idx) => (
          <div key={idx} className="p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl space-y-2">
            <div className="flex gap-2 items-center">
              <input type="text" className={`${smInputCls} flex-1`} value={group.campus} onChange={e => updateCampus(idx, 'campus', e.target.value)} placeholder="Campus name" />
              <button onClick={() => removeCampus(idx)} className="p-2 text-red-500 hover:text-red-700"><Icons.Trash2 className="w-4 h-4" /></button>
            </div>
            <input type="text" className={smInputCls} value={group.messes.join(', ')} onChange={e => updateCampus(idx, 'messes', e.target.value)} placeholder="Mess names (comma-separated)" />
          </div>
        ))}
      </div>

      {/* Mess Pricing */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">Mess Pricing</h3>
          <Button size="sm" variant="secondary" onClick={addPricing}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add Row
          </Button>
        </div>
        <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
          Configure pricing for mess card holders and guests. Leave fields blank or use "—" for not applicable.
        </div>
        {messPricing.map((row: any, idx: number) => (
          <div key={idx} className="p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Row {idx + 1}</span>
              <button onClick={() => removePricing(idx)} className="p-1 text-red-500 hover:text-red-700"><Icons.Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-0.5">Category</label>
                <input type="text" className={smInputCls} value={row.category} onChange={e => updatePricing(idx, 'category', e.target.value)} placeholder="e.g. Mess Card Holders" />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-0.5">Meal</label>
                <input type="text" className={smInputCls} value={row.meal} onChange={e => updatePricing(idx, 'meal', e.target.value)} placeholder="e.g. Breakfast" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-0.5">Card Holder</label>
                <input type="text" className={smInputCls} value={row.cardHolder} onChange={e => updatePricing(idx, 'cardHolder', e.target.value)} placeholder="₹ 0 or —" />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-0.5">Per Day</label>
                <input type="text" className={smInputCls} value={row.perDay} onChange={e => updatePricing(idx, 'perDay', e.target.value)} placeholder="₹ 0 or —" />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-0.5">Guest</label>
                <input type="text" className={smInputCls} value={row.guest} onChange={e => updatePricing(idx, 'guest', e.target.value)} placeholder="₹ 75" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Menu Slides */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">Menu Brochure Slides</h3>
          <Button size="sm" variant="secondary" onClick={() => update({ menuSlides: [...menuSlides, { src: '', alt: '' }] })}>
            <Icons.Plus className="w-4 h-4 mr-1" /> Add Slide
          </Button>
        </div>
        {menuSlides.map((slide, idx) => (
          <Card key={idx}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Slide {idx + 1}</span>
                <button onClick={() => {
                  const updated = menuSlides.filter((_: any, i: number) => i !== idx);
                  update({ menuSlides: updated });
                  deleteImage('dineIn', `menu_${idx}`);
                  onImageChange(`dineIn/menu_${idx}`, null);
                }} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
              </div>
              <ImageUpload
                label={`Menu Slide ${idx + 1}`}
                currentUrl={images[`dineIn/menu_${idx}`] || (slide.src && !slide.src.startsWith('data:') ? slide.src : undefined)}
                section="dineIn"
                slotKey={`menu_${idx}`}
                maxWidth={1200}
                maxHeight={1600}
                onUploaded={url => onImageChange(`dineIn/menu_${idx}`, url)}
                onRemoved={() => onImageChange(`dineIn/menu_${idx}`, null)}
              />
              <input
                type="text"
                className={smInputCls}
                value={slide.alt}
                onChange={e => {
                  const updated = [...menuSlides];
                  updated[idx] = { ...updated[idx], alt: e.target.value };
                  update({ menuSlides: updated });
                }}
                placeholder="Image description / alt text"
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

const VisibilityTab: React.FC<{
  config: LandingPageConfig;
  onChange: (c: LandingPageConfig) => void;
}> = ({ config, onChange }) => {
  const vis = config.visibility || {};
  const sections: { key: keyof NonNullable<LandingPageConfig['visibility']>; label: string }[] = [
    { key: 'hero', label: 'Hero Banner' },
    { key: 'about', label: 'About Section' },
    { key: 'facilities', label: 'Facilities Section' },
    { key: 'dineIn', label: 'Dine-In Section' },
    { key: 'hostels', label: 'Hostels Section' },
    { key: 'gallery', label: 'Gallery Section' },
    { key: 'contact', label: 'Contact Section' },
  ];

  const toggle = (key: string) => {
    const current = (vis as Record<string, boolean | undefined>)[key];
    onChange({ ...config, visibility: { ...vis, [key]: current === false ? true : false } });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-4">
        Toggle sections on or off on the public landing page. Disabled sections will be hidden from visitors.
      </p>
      {sections.map(({ key, label }) => (
        <div key={key} className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl">
          <span className="font-medium text-neutral-800 dark:text-neutral-200">{label}</span>
          <button
            onClick={() => toggle(key)}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              (vis as Record<string, boolean | undefined>)[key] !== false
                ? 'bg-green-500'
                : 'bg-neutral-300 dark:bg-neutral-600'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                (vis as Record<string, boolean | undefined>)[key] !== false ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>
      ))}
    </div>
  );
};

// ---- Main Page ----
const LandingPageCustomizationPage: React.FC = () => {
  const [config, setConfig] = useState<LandingPageConfig>(JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
  const [images, setImages] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('branding');
  const [hasChanges, setHasChanges] = useState(false);

  const warnings = useMemo(() => getTabWarnings(config), [config]);

  const loadConfig = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/v1/config/landing-page');
      const json = await res.json();
      if (json.success && json.data) {
        setConfig(mergeWithDefaults(json.data.config));
        setImages(json.data.images || {});
      }
    } catch (err) {
      console.error('Failed to load landing page config:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadConfig(); }, [loadConfig]);

  const handleConfigChange = (newConfig: LandingPageConfig) => {
    setConfig(newConfig);
    setHasChanges(true);
  };

  const handleImageChange = (key: string, url: string | null) => {
    setImages(prev => {
      if (url === null) {
        const { [key]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: url };
    });
  };

  const saveConfig = async () => {
    const currentWarnings = getTabWarnings(config);
    const tabOrder: TabKey[] = TABS.map(t => t.key);
    const firstBadTab = tabOrder.find(k => currentWarnings[k].length > 0);
    if (firstBadTab) {
      setActiveTab(firstBadTab);
      toast.error(currentWarnings[firstBadTab][0]);
      return;
    }

    setIsSaving(true);
    try {
      const res = await authFetch('/api/v1/config/landing-page', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Landing page config saved');
        setHasChanges(false);
      } else {
        toast.error(json.message || 'Save failed');
      }
    } catch {
      toast.error('Failed to save config');
    } finally {
      setIsSaving(false);
    }
  };

  const resetConfig = async () => {
    if (!confirm('Reset landing page to defaults? This will clear all customizations.')) return;
    setIsSaving(true);
    try {
      const res = await authFetch('/api/v1/config/landing-page', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(null),
      });
      const json = await res.json();
      if (json.success) {
        setConfig(JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
        toast.success('Landing page reset to defaults');
        setHasChanges(false);
      }
    } catch {
      toast.error('Failed to reset config');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner size="lg" />
      </div>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'branding': return <BrandingTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'hero': return <HeroBannersTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'about': return <AboutTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'facilities': return <FacilitiesTab config={config} onChange={handleConfigChange} />;
      case 'dineIn': return <DineInTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'gallery': return <GalleryTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'contact': return <ContactTab config={config} onChange={handleConfigChange} />;
      case 'footer': return <FooterTab config={config} onChange={handleConfigChange} />;
      case 'welcome': return <WelcomeMessageTab config={config} images={images} onChange={handleConfigChange} onImageChange={handleImageChange} />;
      case 'visibility': return <VisibilityTab config={config} onChange={handleConfigChange} />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 max-w-7xl mx-auto"
    >
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Landing Page"
          description="Customize the public landing page content and appearance"
        />
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={resetConfig} disabled={isSaving}>
            <Icons.RotateCcw className="w-4 h-4 mr-2" />
            Reset to Defaults
          </Button>
          <Button variant="outline" onClick={() => window.open('/', '_blank')}>
            <Icons.ExternalLink className="w-4 h-4 mr-2" />
            Preview
          </Button>
          <Button onClick={saveConfig} disabled={isSaving || !hasChanges}>
            {isSaving ? <Spinner size="sm" className="mr-2" /> : <Icons.Save className="w-4 h-4 mr-2" />}
            Save Changes
          </Button>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Sidebar tabs */}
        <div className="w-48 shrink-0">
          <nav className="space-y-1">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {tab.icon}
                {tab.label}
                {warnings[tab.key].length > 0 && (
                  <span className="ml-auto w-5 h-5 flex items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 text-xs font-bold">
                    {warnings[tab.key].length}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Content area */}
        <Card className="flex-1 min-w-0">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">
              {TABS.find(t => t.key === activeTab)?.label}
            </h2>
            {renderTab()}
          </CardContent>
        </Card>
      </div>

      {/* Sticky unsaved changes banner */}
      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 bg-amber-500 dark:bg-amber-600 text-slate-900 py-3 px-6 flex items-center justify-center gap-4 shadow-lg z-50">
          <span className="font-semibold">You have unsaved changes</span>
          <Button size="sm" onClick={saveConfig} disabled={isSaving} className="bg-slate-900 text-white hover:bg-slate-800">
            {isSaving ? <Spinner size="sm" className="mr-2" /> : <Icons.Save className="w-4 h-4 mr-2" />}
            Save Now
          </Button>
        </div>
      )}
    </motion.div>
  );
};

export default LandingPageCustomizationPage;
