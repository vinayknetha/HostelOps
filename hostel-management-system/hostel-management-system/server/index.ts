import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import { registerObjectStorageRoutes } from './replit_integrations/object_storage';
import multer from 'multer';
import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
import { signAccessToken, signRefreshToken } from './utils/jwt.js';
import { getTenantId } from './utils/tenant.js';
import { authMiddleware } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },  // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.xlsx', '.xls'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

const app = express();
const PORT = parseInt(process.env.PORT || '5000', 10);

app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:5000',
    'http://localhost:5173',
    'https://nitchostel.in',
    'https://www.nitchostel.in',
    /\.replit\.dev$/,
    /\.replit\.app$/,
    /\.repl\.co$/,
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));
app.use(express.json());

// Normalize /api/v1/* to /api/* so frontend v1-prefixed calls hit existing routes
app.use((req, _res, next) => {
  if (req.url.startsWith('/api/v1/')) {
    req.url = '/api/' + req.url.slice('/api/v1/'.length);
  }
  next();
});

app.use(authMiddleware);

// Health check endpoint - responds immediately for deployment verification
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  max: 10,
});

registerObjectStorageRoutes(app);

// =====================================================
// Ensure all tables and columns exist in the database
// This keeps the Replit development Neon branch in sync
// with the production schema, preventing destructive
// migration warnings during deployment.
// =====================================================
async function ensureSchema() {
  try {
    await pool.query(`
      -- Extended hostel tables (created by .NET DatabaseMigrationService)
      CREATE TABLE IF NOT EXISTS amenities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID REFERENCES tenants(tenantid),
          category VARCHAR(50) NOT NULL,
          name VARCHAR(100) NOT NULL,
          code VARCHAR(50) NOT NULL,
          description TEXT,
          icon VARCHAR(50),
          displayorder INTEGER DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(code)
      );

      CREATE TABLE IF NOT EXISTS hostelamenities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          amenityid UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
          isavailable BOOLEAN DEFAULT TRUE,
          notes TEXT,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(hostelid, amenityid)
      );

      CREATE TABLE IF NOT EXISTS hostelgallery (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          title VARCHAR(200) NOT NULL,
          description TEXT,
          imagedata TEXT NOT NULL,
          mimetype VARCHAR(50) DEFAULT 'image/jpeg',
          filename VARCHAR(255),
          filesize BIGINT DEFAULT 0,
          displayorder INTEGER DEFAULT 0,
          isprimary BOOLEAN DEFAULT FALSE,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          createdby UUID,
          updatedby UUID
      );

      CREATE TABLE IF NOT EXISTS hostelnotices (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          title VARCHAR(500) NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          type VARCHAR(50) NOT NULL DEFAULT 'General',
          ispinned BOOLEAN DEFAULT FALSE,
          publishdate TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          expirydate TIMESTAMP,
          imageurl TEXT,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS hostelfloors (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          floornumber INTEGER NOT NULL DEFAULT 0,
          floorname VARCHAR(100) NOT NULL DEFAULT '',
          displayorder INTEGER NOT NULL DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS hostelwardens (
          hostelwardenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
          role VARCHAR(50) NOT NULL DEFAULT 'Warden',
          isprimary BOOLEAN NOT NULL DEFAULT FALSE,
          createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP,
          UNIQUE(hostelid, userid)
      );

      CREATE TABLE IF NOT EXISTS hostelapprovers (
          approverid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
          approvallevel INTEGER NOT NULL DEFAULT 1,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Fix hostelwardens table if it was created with wrong schema
    // (CREATE TABLE IF NOT EXISTS won't alter an existing table)
    await pool.query(`
      DO $$ BEGIN
        -- Add isprimary if missing
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelwardens' AND column_name='isprimary') THEN
          ALTER TABLE hostelwardens ADD COLUMN isprimary BOOLEAN NOT NULL DEFAULT FALSE;
        END IF;
        -- Drop isactive if it exists (was added by mistake, production uses isprimary)
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelwardens' AND column_name='isactive') THEN
          ALTER TABLE hostelwardens DROP COLUMN isactive;
        END IF;
        -- Fix role to NOT NULL
        ALTER TABLE hostelwardens ALTER COLUMN role SET NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN role SET DEFAULT 'Warden';
        -- Fix createdat to NOT NULL
        ALTER TABLE hostelwardens ALTER COLUMN createdat SET NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN createdat SET DEFAULT CURRENT_TIMESTAMP;
        -- Fix updatedat to nullable with no default
        ALTER TABLE hostelwardens ALTER COLUMN updatedat DROP NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN updatedat DROP DEFAULT;
        -- Add unique constraint if missing
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE table_name='hostelwardens' AND constraint_type='UNIQUE'
        ) THEN
          ALTER TABLE hostelwardens ADD CONSTRAINT hostelwardens_hostelid_userid_key UNIQUE(hostelid, userid);
        END IF;
      END $$;
    `);

    // Add columns that may be missing from base EF Core schema
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='approvallevels' AND column_name='approverrolecode') THEN
          ALTER TABLE approvallevels ADD COLUMN approverrolecode VARCHAR(50);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='rooms' AND column_name='dailyrate') THEN
          ALTER TABLE rooms ADD COLUMN dailyrate DECIMAL(10,2);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='imageurl') THEN
          ALTER TABLE hostels ADD COLUMN imageurl TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='campus') THEN
          ALTER TABLE hostels ADD COLUMN campus INTEGER;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='convener_id') THEN
          ALTER TABLE hostels ADD COLUMN convener_id UUID REFERENCES users(userid) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='department') THEN
          ALTER TABLE bookings ADD COLUMN department VARCHAR(200);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='invitedby') THEN
          ALTER TABLE bookings ADD COLUMN invitedby VARCHAR(500);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='internalnotes') THEN
          ALTER TABLE bookings ADD COLUMN internalnotes TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymentlink') THEN
          ALTER TABLE bookings ADD COLUMN paymentlink TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymenttoken') THEN
          ALTER TABLE bookings ADD COLUMN paymenttoken TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymentlinkexpiry') THEN
          ALTER TABLE bookings ADD COLUMN paymentlinkexpiry TIMESTAMP;
        END IF;
        -- Tenant table columns that may be missing from initial migration
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='domain') THEN
          ALTER TABLE tenants ADD COLUMN domain TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='secondarycolor') THEN
          ALTER TABLE tenants ADD COLUMN secondarycolor TEXT;
        END IF;
      END $$;
    `);

    // Create indexes that match production
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_amenities_category ON amenities(category);
      CREATE INDEX IF NOT EXISTS idx_amenities_code ON amenities(code);
      CREATE INDEX IF NOT EXISTS idx_hostelamenities_hostelid ON hostelamenities(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelgallery_hostelid ON hostelgallery(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelgallery_isprimary ON hostelgallery(isprimary);
      CREATE INDEX IF NOT EXISTS idx_hostelnotices_hostelid ON hostelnotices(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelnotices_publishdate ON hostelnotices(publishdate DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_hostelfloors_hostel_floor ON hostelfloors(hostelid, floornumber);
    `);

    console.log('[Schema] All tables, columns and indexes verified');
  } catch (error) {
    console.error('[Schema] Error ensuring schema:', error);
  }
}

// Run schema sync on startup
ensureSchema();

// Debug endpoint to check table schema - development only
if (process.env.NODE_ENV === 'development') {
  app.get('/debug/schema/:table', async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_name = $1
        ORDER BY ordinal_position
      `, [req.params.table]);
      res.json(result.rows);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}

app.get('/api/excel-template', (req, res) => {
  const wb = XLSX.utils.book_new();
  const wsData = [
    ['Name', 'Email', 'Phone', 'ID Type', 'ID Number'],
    ['Prof. John Doe', 'john.doe@example.com', '+91 9876543210', 'Aadhaar', '1234 5678 9012'],
    ['Dr. Jane Smith', 'jane.smith@example.com', '+91 9876543211', 'Passport', 'A12345678'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 25 }, { wch: 30 }, { wch: 18 }, { wch: 15 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Guest List');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="guest_list_template.xlsx"');
  res.send(buffer);
});

app.post('/api/parse-excel', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (jsonData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty' });
    }

    const guests = jsonData.map((row: any) => {
      const name = row['Name'] || row['name'] || row['Full Name'] || row['Guest Name'] || '';
      const email = row['Email'] || row['email'] || row['E-mail'] || '';
      const phone = row['Phone'] || row['phone'] || row['Mobile'] || row['Contact'] || '';
      const idType = row['ID Type'] || row['Id Type'] || row['ID Proof Type'] || 'Aadhaar';
      const idNumber = row['ID Number'] || row['Id Number'] || row['ID Proof Number'] || '';

      return { name, email, phone, idType, idNumber };
    }).filter((g: any) => g.name && g.email);

    if (guests.length === 0) {
      return res.status(400).json({ 
        error: 'No valid guest data found. Ensure columns: Name, Email, Phone, ID Type, ID Number' 
      });
    }

    res.json({ guests, count: guests.length });
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    res.status(500).json({ error: 'Failed to parse Excel file' });
  }
});

// Campus enum: DB stores integer, frontend expects string
const CAMPUS_MAP: Record<number, string> = { 1: 'Central', 2: 'West', 3: 'WestLadies' };

app.get('/api/hostels', async (req, res) => {
  try {
    // Fetch hostels with warden, caretaker, convener user details
    const result = await pool.query(`
      SELECT
        h.*,
        w.userid AS w_id, w.email AS w_email, w.firstname AS w_first, w.lastname AS w_last,
        c.userid AS c_id, c.email AS c_email, c.firstname AS c_first, c.lastname AS c_last,
        cv.userid AS cv_id, cv.email AS cv_email, cv.firstname AS cv_first, cv.lastname AS cv_last
      FROM hostels h
      LEFT JOIN users w ON h.wardenid = w.userid
      LEFT JOIN users c ON h.caretakerid = c.userid
      LEFT JOIN users cv ON h.convener_id = cv.userid
      WHERE h.isactive = true
      ORDER BY h.hostelname
    `);

    // Fetch all warden assignments from junction table
    const wardensResult = await pool.query(`
      SELECT hw.hostelid, hw.isprimary, hw.role,
             u.userid AS id, u.email, u.firstname, u.lastname
      FROM hostelwardens hw
      JOIN users u ON hw.userid = u.userid
      WHERE hw.isprimary IS NOT NULL OR hw.role IS NOT NULL
      ORDER BY hw.hostelid, hw.isprimary DESC
    `);

    // Group wardens by hostelid
    const wardensByHostel: Record<string, any[]> = {};
    for (const w of wardensResult.rows) {
      const hid = w.hostelid;
      if (!wardensByHostel[hid]) wardensByHostel[hid] = [];
      wardensByHostel[hid].push({
        id: w.id,
        email: w.email,
        fullName: `${w.firstname || ''} ${w.lastname || ''}`.trim(),
        role: w.role || 'Warden',
        isPrimary: w.isprimary || false,
      });
    }

    // Map to DTO format expected by frontend
    const hostels = result.rows.map((h: any) => ({
      id: h.hostelid,
      tenantId: h.tenantid,
      name: h.hostelname,
      code: h.hostelcode,
      type: h.hosteltype,
      campus: h.campus != null ? (CAMPUS_MAP[h.campus] || String(h.campus)) : undefined,
      description: h.description,
      address: h.address,
      imageUrl: h.imageurl,
      contactPhone: h.contactphone,
      contactEmail: h.contactemail,
      totalRooms: h.totalrooms || 0,
      totalBeds: h.totalbeds || 0,
      isActive: h.isactive,
      wardenId: h.wardenid,
      caretakerId: h.caretakerid,
      convenerId: h.convener_id,
      warden: h.w_id ? { id: h.w_id, email: h.w_email, fullName: `${h.w_first || ''} ${h.w_last || ''}`.trim() } : undefined,
      caretaker: h.c_id ? { id: h.c_id, email: h.c_email, fullName: `${h.c_first || ''} ${h.c_last || ''}`.trim() } : undefined,
      convener: h.cv_id ? { id: h.cv_id, email: h.cv_email, fullName: `${h.cv_first || ''} ${h.cv_last || ''}`.trim() } : undefined,
      wardens: wardensByHostel[h.hostelid] || [],
    }));

    res.json(hostels);
  } catch (error) {
    console.error('Error fetching hostels:', error);
    res.status(500).json({ error: 'Failed to fetch hostels' });
  }
});

app.get('/api/hostels/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT h.*,
        w.userid AS w_id, w.email AS w_email, w.firstname AS w_first, w.lastname AS w_last,
        c.userid AS c_id, c.email AS c_email, c.firstname AS c_first, c.lastname AS c_last,
        cv.userid AS cv_id, cv.email AS cv_email, cv.firstname AS cv_first, cv.lastname AS cv_last
      FROM hostels h
      LEFT JOIN users w ON h.wardenid = w.userid
      LEFT JOIN users c ON h.caretakerid = c.userid
      LEFT JOIN users cv ON h.convener_id = cv.userid
      WHERE h.hostelid = $1
    `, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Hostel not found' });
    }
    const h = result.rows[0];

    // Fetch wardens from junction table
    const wardensResult = await pool.query(`
      SELECT hw.isprimary, hw.role, u.userid AS id, u.email, u.firstname, u.lastname
      FROM hostelwardens hw JOIN users u ON hw.userid = u.userid
      WHERE hw.hostelid = $1
      ORDER BY hw.isprimary DESC
    `, [req.params.id]);

    res.json({
      id: h.hostelid, tenantId: h.tenantid, name: h.hostelname, code: h.hostelcode,
      type: h.hosteltype, campus: h.campus != null ? (CAMPUS_MAP[h.campus] || String(h.campus)) : undefined,
      description: h.description, address: h.address, imageUrl: h.imageurl,
      contactPhone: h.contactphone, contactEmail: h.contactemail,
      totalRooms: h.totalrooms || 0, totalBeds: h.totalbeds || 0, isActive: h.isactive,
      wardenId: h.wardenid, caretakerId: h.caretakerid, convenerId: h.convener_id,
      warden: h.w_id ? { id: h.w_id, email: h.w_email, fullName: `${h.w_first || ''} ${h.w_last || ''}`.trim() } : undefined,
      caretaker: h.c_id ? { id: h.c_id, email: h.c_email, fullName: `${h.c_first || ''} ${h.c_last || ''}`.trim() } : undefined,
      convener: h.cv_id ? { id: h.cv_id, email: h.cv_email, fullName: `${h.cv_first || ''} ${h.cv_last || ''}`.trim() } : undefined,
      wardens: wardensResult.rows.map((w: any) => ({
        id: w.id, email: w.email, fullName: `${w.firstname || ''} ${w.lastname || ''}`.trim(),
        role: w.role || 'Warden', isPrimary: w.isprimary || false,
      })),
    });
  } catch (error) {
    console.error('Error fetching hostel:', error);
    res.status(500).json({ error: 'Failed to fetch hostel' });
  }
});

app.get('/api/hostels/:id/gallery', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM galleryimages WHERE hostelid = $1 AND isactive = true ORDER BY displayorder',
      [req.params.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching gallery:', error);
    res.status(500).json({ error: 'Failed to fetch gallery' });
  }
});

app.post('/api/hostels/:id/gallery', async (req, res) => {
  try {
    const { title, category, imageUrl, thumbnailUrl } = req.body;
    const tenantId = await getTenantId(pool);
    
    const result = await pool.query(
      `INSERT INTO galleryimages (imageid, tenantid, hostelid, title, category, imageurl, thumbnailurl, displayorder, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 
         (SELECT COALESCE(MAX(displayorder), 0) + 1 FROM galleryimages WHERE hostelid = $2),
         true, NOW())
       RETURNING *`,
      [tenantId, req.params.id, title, category, imageUrl, thumbnailUrl]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error adding gallery image:', error);
    res.status(500).json({ error: 'Failed to add gallery image' });
  }
});

app.delete('/api/gallery/:imageId', async (req, res) => {
  try {
    await pool.query('UPDATE galleryimages SET isactive = false WHERE imageid = $1', [req.params.imageId]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting gallery image:', error);
    res.status(500).json({ error: 'Failed to delete gallery image' });
  }
});

// Hostel Approvers API
app.get('/api/hostels/:id/approvers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        ha.approverid,
        ha.hostelid,
        ha.userid,
        ha.approvallevel,
        ha.isactive,
        ha.createdat,
        u.firstname,
        u.lastname,
        u.email,
        CONCAT(u.firstname, ' ', u.lastname) as fullname
      FROM hostelapprovers ha
      JOIN users u ON ha.userid = u.userid
      WHERE ha.hostelid = $1 AND ha.isactive = true
      ORDER BY ha.approvallevel, u.firstname
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching hostel approvers:', error);
    res.status(500).json({ error: 'Failed to fetch approvers' });
  }
});

app.post('/api/hostels/:id/approvers', async (req, res) => {
  try {
    const { userId, approvalLevel } = req.body;
    const hostelId = req.params.id;
    
    // Check if approver already exists
    const existing = await pool.query(
      'SELECT * FROM hostelapprovers WHERE hostelid = $1 AND userid = $2 AND approvallevel = $3 AND isactive = true',
      [hostelId, userId, approvalLevel]
    );
    
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Approver already exists at this level' });
    }
    
    const result = await pool.query(`
      INSERT INTO hostelapprovers (hostelid, userid, approvallevel, isactive, createdat, updatedat)
      VALUES ($1, $2, $3, true, NOW(), NOW())
      RETURNING *
    `, [hostelId, userId, approvalLevel]);
    
    // Fetch user details for response
    const userResult = await pool.query(
      'SELECT firstname, lastname, email FROM users WHERE userid = $1',
      [userId]
    );
    
    res.json({
      ...result.rows[0],
      ...userResult.rows[0],
      fullname: `${userResult.rows[0].firstname} ${userResult.rows[0].lastname}`
    });
  } catch (error) {
    console.error('Error adding hostel approver:', error);
    res.status(500).json({ error: 'Failed to add approver' });
  }
});

app.delete('/api/hostels/:id/approvers/:approverId', async (req, res) => {
  try {
    const { id: hostelId, approverId } = req.params;
    
    // Check how many active approvers remain at this level
    const approverInfo = await pool.query(
      'SELECT approvallevel FROM hostelapprovers WHERE approverid = $1',
      [approverId]
    );
    
    if (approverInfo.rows.length === 0) {
      return res.status(404).json({ error: 'Approver not found' });
    }
    
    const level = approverInfo.rows[0].approvallevel;
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM hostelapprovers WHERE hostelid = $1 AND approvallevel = $2 AND isactive = true',
      [hostelId, level]
    );
    
    if (parseInt(countResult.rows[0].count) <= 1) {
      return res.status(400).json({ error: 'Cannot remove the last approver at this level' });
    }
    
    await pool.query(
      'UPDATE hostelapprovers SET isactive = false, updatedat = NOW() WHERE approverid = $1',
      [approverId]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error removing hostel approver:', error);
    res.status(500).json({ error: 'Failed to remove approver' });
  }
});

// Get available users for approver selection
app.get('/api/users/available-approvers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        u.userid,
        u.firstname,
        u.lastname,
        u.email,
        CONCAT(u.firstname, ' ', u.lastname) as fullname
      FROM users u
      WHERE u.isactive = true
      ORDER BY u.firstname, u.lastname
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching available approvers:', error);
    res.status(500).json({ error: 'Failed to fetch available approvers' });
  }
});

app.get('/api/room-types', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roomtypes WHERE isactive = true ORDER BY defaulttariff');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching room types:', error);
    res.status(500).json({ error: 'Failed to fetch room types' });
  }
});

app.get('/api/rooms', async (req, res) => {
  try {
    const { hostelId } = req.query;
    let query = `
      SELECT r.*, h.hostelname, h.hostelcode, rt.typename as roomtypename, rt.defaulttariff
      FROM rooms r 
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE r.isactive = true
    `;
    const params: string[] = [];
    
    if (hostelId) {
      params.push(hostelId as string);
      query += ` AND r.hostelid = $${params.length}`;
    }
    
    query += ' ORDER BY r.roomnumber';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

app.get('/api/rooms/stats', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        h.hostelid,
        h.hostelname,
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE r.status = 'Available') as available,
        COUNT(*) FILTER (WHERE r.status = 'Occupied') as occupied,
        COUNT(*) FILTER (WHERE r.status IN ('Maintenance', 'Blocked')) as other
      FROM rooms r
      JOIN hostels h ON r.hostelid = h.hostelid
      WHERE r.isactive = true
      GROUP BY h.hostelid, h.hostelname
      ORDER BY h.hostelname
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching room stats:', error);
    res.status(500).json({ error: 'Failed to fetch room stats' });
  }
});

app.get('/api/bookings', async (req, res) => {
  try {
    const { status, hostelId } = req.query;
    let query = `
      SELECT DISTINCT ON (b.bookingid)
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        h.hostelname,
        h.hostelcode,
        h.hostelid as booking_hostelid
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
    `;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (status && status !== 'all') {
      params.push(status as string);
      conditions.push(`b.status = $${params.length}`);
    }
    
    if (hostelId) {
      params.push(hostelId as string);
      conditions.push(`r.hostelid = $${params.length}`);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY b.bookingid, b.createdat DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

app.get('/api/bookings/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        g.organization as guest_organization,
        g.address as guest_address,
        g.idprooftype as guest_idtype,
        g.idproofnumber as guest_idnumber,
        h.hostelname,
        h.hostelcode,
        h.hostelid as booking_hostelid,
        u.firstname as invitedby_name,
        u.email as invitedby_email,
        u.department as invitedbydepartment,
        COALESCE(
          (SELECT string_agg(r.roomnumber, ', ' ORDER BY r.roomnumber)
           FROM bookingrooms br
           JOIN rooms r ON br.roomid = r.roomid
           WHERE br.bookingid = b.bookingid),
          'To be assigned'
        ) as roomnumbers
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN users u ON b.invitedbyuserid = u.userid
      WHERE b.bookingid = $1
      LIMIT 1
    `, [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching booking:', error);
    res.status(500).json({ error: 'Failed to fetch booking' });
  }
});

app.get('/api/guests/:id/bookings', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT ON (b.bookingid)
        b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
        b.purpose, b.totalamount, b.paymentstatus, b.createdat,
        h.hostelname
      FROM bookings b
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      WHERE b.guestid = $1
      ORDER BY b.bookingid, b.createdat DESC
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching guest bookings:', error);
    res.status(500).json({ error: 'Failed to fetch guest bookings' });
  }
});

app.get('/api/guests', async (req, res) => {
  try {
    const { hostelId } = req.query;
    
    let query: string;
    const params: string[] = [];
    
    if (hostelId) {
      params.push(hostelId as string);
      query = `
        SELECT DISTINCT g.*, 
          (SELECT COUNT(*) FROM bookings b WHERE b.guestid = g.guestid) as total_bookings
        FROM guests g 
        JOIN bookings b ON g.guestid = b.guestid
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
        ORDER BY g.createdat DESC
      `;
    } else {
      query = `
        SELECT g.*, 
          (SELECT COUNT(*) FROM bookings b WHERE b.guestid = g.guestid) as total_bookings
        FROM guests g 
        ORDER BY g.createdat DESC
      `;
    }
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching guests:', error);
    res.status(500).json({ error: 'Failed to fetch guests' });
  }
});

app.get('/api/users/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.phone,
             u.department, u.designation, u.profileimageurl, u.isactive,
             u.hostelid, h.hostelname,
             array_agg(r.rolename) FILTER (WHERE r.rolename IS NOT NULL) as roles
      FROM users u
      LEFT JOIN hostels h ON u.hostelid = h.hostelid
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      WHERE u.userid = $1
      GROUP BY u.userid, h.hostelname
    `, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const u = result.rows[0];
    res.json({
      success: true,
      data: {
        id: u.userid,
        email: u.email,
        firstName: u.firstname,
        lastName: u.lastname,
        displayName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        phone: u.phone,
        department: u.department,
        designation: u.designation,
        profileImageUrl: u.profileimageurl,
        hostelId: u.hostelid,
        hostelName: u.hostelname,
        isActive: u.isactive,
        roles: u.roles || [],
      },
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, u.designation, u.isactive, u.createdat, u.hostelid,
        array_agg(r.rolename) as roles
      FROM users u
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      GROUP BY u.userid
      ORDER BY u.createdat DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { email, firstname, lastname, phone, department, designation, hostelid, password } = req.body;
    
    if (!email || !firstname) {
      return res.status(400).json({ error: 'Email and First Name are required' });
    }
    
    const existingUser = await pool.query('SELECT userid FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'A user with this email already exists' });
    }
    
    const tenantId = await getTenantId(pool);
    const hashedPassword = await bcrypt.hash(password || 'Welcome@123', 10);

    const result = await pool.query(`
      INSERT INTO users (tenantid, email, passwordhash, firstname, lastname, phone, department, designation, hostelid, isactive, createdat, updatedat)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW(), NOW())
      RETURNING userid, tenantid, email, firstname, lastname, phone, department, designation, hostelid, isactive, createdat, updatedat
    `, [tenantId, email, hashedPassword, firstname, lastname || '', phone || '', department || '', designation || '', hostelid || null]);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    const { firstname, lastname, phone, department, designation, isactive, hostelid } = req.body;
    const result = await pool.query(`
      UPDATE users 
      SET firstname = COALESCE($1, firstname),
          lastname = COALESCE($2, lastname),
          phone = COALESCE($3, phone),
          department = COALESCE($4, department),
          designation = COALESCE($5, designation),
          isactive = COALESCE($6, isactive),
          hostelid = COALESCE($7, hostelid),
          updatedat = NOW()
      WHERE userid = $8
      RETURNING *
    `, [firstname, lastname, phone, department, designation, isactive, hostelid || null, req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

const APPROVAL_LEVELS = [
  { level: 1, name: 'Inviting Staff' },
  { level: 2, name: 'Reporting Authority' },
  { level: 3, name: 'Hostel Administration' }
];

app.get('/api/approvals', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        g.organization as guest_organization,
        h.hostelname,
        CONCAT(u.firstname, ' ', u.lastname) as invitedby_name,
        u.email as invitedby_email
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN users u ON b.invitedbyuserid = u.userid
      WHERE b.status = 'Pending'
      ORDER BY b.currentapprovallevel ASC, b.createdat DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching approvals:', error);
    res.status(500).json({ error: 'Failed to fetch approvals' });
  }
});

app.get('/api/bookings/:id/approval-history', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        ah.approvalid,
        ah.bookingid,
        ah.levelorder as approvallevel,
        ah.action,
        ah.comments,
        ah.actionat as createdat,
        CONCAT(u.firstname, ' ', u.lastname) as approvername
      FROM approvalhistory ah
      LEFT JOIN users u ON ah.approveruserid = u.userid
      WHERE ah.bookingid = $1 
      ORDER BY ah.levelorder ASC, ah.actionat ASC
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching approval history:', error);
    res.status(500).json({ error: 'Failed to fetch approval history' });
  }
});

app.post('/api/bookings/:id/approve', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { approverId, approverName, comments } = req.body;
    const bookingId = req.params.id;
    
    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE bookingid = $1',
      [bookingId]
    );
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    const currentLevel = booking.currentapprovallevel || 1;
    const levelInfo = APPROVAL_LEVELS.find(l => l.level === currentLevel) || APPROVAL_LEVELS[0];
    
    // Get the levelid from approvallevels table
    const levelResult = await client.query(
      'SELECT levelid FROM approvallevels WHERE levelorder = $1 LIMIT 1',
      [currentLevel]
    );
    const levelId = levelResult.rows[0]?.levelid;
    
    if (!levelId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Approval level not configured' });
    }
    
    await client.query(`
      INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Approved', $5, NOW())
    `, [bookingId, levelId, currentLevel, approverId, comments || null]);
    
    let newStatus = booking.status;
    let newLevel = currentLevel + 1;
    let paymentLink: string | null = null;
    
    if (currentLevel >= 3) {
      newStatus = 'PaymentPending';
      newLevel = 3;
      
      const crypto = require('crypto');
      const paymentToken = crypto.randomBytes(32).toString('hex');
      paymentLink = `/pay/${paymentToken}`;
      
      await client.query(`
        UPDATE bookings 
        SET paymentlink = $1, 
            paymenttoken = $2,
            paymentlinkexpiry = NOW() + INTERVAL '48 hours'
        WHERE bookingid = $3
      `, [paymentLink, paymentToken, bookingId]);
      
      const guestResult = await client.query(
        'SELECT g.email, g.firstname, g.lastname FROM guests g WHERE g.guestid = $1',
        [booking.guestid]
      );
      const guest = guestResult.rows[0];
      
      if (guest) {
        const tenantId = await getTenantId(pool);
        
        await client.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientemail,
            subject, body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'Email', $2,
            $3, $4, 'Payment', $5, 'Pending', NOW()
          )
        `, [
          tenantId,
          guest.email,
          `Payment Required - Booking ${booking.bookingnumber}`,
          `Dear ${guest.firstname || 'Guest'},\n\nYour booking ${booking.bookingnumber} has been approved!\n\nPlease complete your payment within 48 hours to confirm your reservation.\n\nTotal Amount: Rs. ${booking.totalamount}\n\nPayment Link: ${paymentLink}\n\nBest regards,\nNIT Calicut Guest House`,
          bookingId
        ]);
      }
    }
    
    await client.query(`
      UPDATE bookings 
      SET currentapprovallevel = $1, 
          status = $2::varchar, 
          approvedat = CASE WHEN $2::varchar = 'PaymentPending' THEN NOW() ELSE approvedat END,
          updatedat = NOW()
      WHERE bookingid = $3
    `, [newLevel, newStatus, bookingId]);
    
    await client.query('COMMIT');
    
    const updatedBooking = await pool.query('SELECT * FROM bookings WHERE bookingid = $1', [bookingId]);
    res.json({ 
      booking: updatedBooking.rows[0],
      message: newStatus === 'PaymentPending' 
        ? 'Booking fully approved! Payment link sent to guest.' 
        : `Approved at level ${currentLevel}. Pending level ${newLevel} approval.`,
      fullyApproved: newStatus === 'PaymentPending',
      paymentLink: paymentLink
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error approving booking:', error);
    res.status(500).json({ error: 'Failed to approve booking' });
  } finally {
    client.release();
  }
});

app.post('/api/bookings/:id/reject', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { approverId, approverName, comments } = req.body;
    const bookingId = req.params.id;
    
    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE bookingid = $1',
      [bookingId]
    );
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    const currentLevel = booking.currentapprovallevel || 1;
    const levelInfo = APPROVAL_LEVELS.find(l => l.level === currentLevel) || APPROVAL_LEVELS[0];
    
    // Get the levelid from approvallevels table
    const levelResult = await client.query(
      'SELECT levelid FROM approvallevels WHERE levelorder = $1 LIMIT 1',
      [currentLevel]
    );
    const levelId = levelResult.rows[0]?.levelid;
    
    if (!levelId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Approval level not configured' });
    }
    
    await client.query(`
      INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Rejected', $5, NOW())
    `, [bookingId, levelId, currentLevel, approverId, comments || null]);
    
    await client.query(`
      UPDATE bookings 
      SET status = 'Rejected', 
          cancellationreason = $1,
          cancelledat = NOW(),
          updatedat = NOW()
      WHERE bookingid = $2
    `, [comments || 'Rejected during approval process', bookingId]);
    
    await client.query('COMMIT');
    
    const updatedBooking = await pool.query('SELECT * FROM bookings WHERE bookingid = $1', [bookingId]);
    res.json({ 
      booking: updatedBooking.rows[0],
      message: 'Booking rejected'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error rejecting booking:', error);
    res.status(500).json({ error: 'Failed to reject booking' });
  } finally {
    client.release();
  }
});

// Lightweight sidebar badge counts - single query instead of 5 full-entity fetches
app.get('/api/sidebar-counts', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { hostelId } = req.query;

    const params: string[] = [tenantId];
    const hostelFilter = hostelId ? (params.push(hostelId as string), ` AND hostelid = $${params.length}`) : '';

    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM bookings WHERE tenantid = $1${hostelFilter}) AS bookings,
        (SELECT COUNT(*) FROM bookings WHERE tenantid = $1 AND status IN ('PENDING_APPROVAL','SUBMITTED')${hostelFilter}) AS pending_approvals,
        (SELECT COUNT(*) FROM rooms WHERE tenantid = $1${hostelFilter}) AS rooms,
        (SELECT COUNT(*) FROM guests WHERE tenantid = $1) AS guests,
        (SELECT COUNT(*) FROM hostels WHERE tenantid = $1) AS hostels
    `, params);

    const row = result.rows[0] || {};
    res.json({
      bookings: parseInt(row.bookings) || 0,
      pendingApprovals: parseInt(row.pending_approvals) || 0,
      rooms: parseInt(row.rooms) || 0,
      guests: parseInt(row.guests) || 0,
      hostels: parseInt(row.hostels) || 0,
    });
  } catch (error: any) {
    console.error('Error fetching sidebar counts:', error);
    res.status(500).json({ error: 'Failed to fetch counts' });
  }
});

app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const { hostelId } = req.query;
    
    let bookingsQuery: string;
    let roomsQuery: string;
    let guestsQuery: string;
    let revenueQuery: string;
    const params = hostelId ? [hostelId] : [];
    
    if (hostelId) {
      bookingsQuery = `
        SELECT 
          COUNT(DISTINCT b.bookingid) as total,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Pending') as pending,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'PaymentPending') as payment_pending,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Confirmed') as confirmed,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Checked In') as checked_in,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Completed') as completed
        FROM bookings b
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
      roomsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Available') as available,
          COUNT(*) FILTER (WHERE status = 'Occupied') as occupied
        FROM rooms WHERE isactive = true AND hostelid = $1
      `;
      guestsQuery = `
        SELECT COUNT(DISTINCT g.guestid) as total 
        FROM guests g
        JOIN bookings b ON g.guestid = b.guestid
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
      revenueQuery = `
        SELECT COALESCE(SUM(b.paidamount), 0) as total 
        FROM bookings b
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
    } else {
      bookingsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Pending') as pending,
          COUNT(*) FILTER (WHERE status = 'PaymentPending') as payment_pending,
          COUNT(*) FILTER (WHERE status = 'Confirmed') as confirmed,
          COUNT(*) FILTER (WHERE status = 'Checked In') as checked_in,
          COUNT(*) FILTER (WHERE status = 'Completed') as completed
        FROM bookings
      `;
      roomsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Available') as available,
          COUNT(*) FILTER (WHERE status = 'Occupied') as occupied
        FROM rooms WHERE isactive = true
      `;
      guestsQuery = 'SELECT COUNT(*) as total FROM guests';
      revenueQuery = 'SELECT COALESCE(SUM(paidamount), 0) as total FROM bookings';
    }
    
    const [bookings, rooms, guests, revenue] = await Promise.all([
      pool.query(bookingsQuery, params),
      pool.query(roomsQuery, params),
      pool.query(guestsQuery, params),
      pool.query(revenueQuery, params)
    ]);
    
    res.json({
      bookings: bookings.rows[0],
      rooms: rooms.rows[0],
      guests: guests.rows[0],
      revenue: revenue.rows[0]
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

app.get('/api/dashboard/recent-bookings', async (req, res) => {
  try {
    const { hostelId } = req.query;
    let query = `
      SELECT DISTINCT ON (b.bookingid)
        b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate, 
        b.totalamount, b.createdat,
        g.firstname as guest_firstname, g.lastname as guest_lastname,
        h.hostelname
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
    `;
    const params: string[] = [];
    
    if (hostelId) {
      params.push(hostelId as string);
      query += ` WHERE r.hostelid = $1`;
    }
    
    query += ` ORDER BY b.bookingid, b.createdat DESC LIMIT 10`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching recent bookings:', error);
    res.status(500).json({ error: 'Failed to fetch recent bookings' });
  }
});

app.patch('/api/bookings/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const result = await pool.query(
      'UPDATE bookings SET status = $1, updatedat = NOW() WHERE bookingid = $2 RETURNING *',
      [status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ error: 'Failed to update booking status' });
  }
});

app.post('/api/bookings', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const {
      hostelId,
      roomTypeId,
      checkInDate,
      checkOutDate,
      guestDetails,
      bookingDetails,
      totalAmount,
      nights,
    } = req.body;
    
    const tenantId = await getTenantId(pool);

    const defaultUserResult = await client.query(
      "SELECT userid FROM users WHERE email = 'admin@nitc.ac.in' LIMIT 1"
    );
    const defaultUserId = defaultUserResult.rows[0]?.userid;

    const nameParts = guestDetails.fullName.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    const fullPhone = `${guestDetails.phoneCountryCode} ${guestDetails.phoneNumber}`;
    
    const guestResult = await client.query(
      `INSERT INTO guests (
        guestid, tenantid, firstname, lastname, email, phone, 
        idprooftype, idproofnumber, address, organization, designation, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW()
      ) RETURNING guestid`,
      [
        tenantId,
        firstName,
        lastName,
        guestDetails.email,
        fullPhone,
        guestDetails.idProofType,
        guestDetails.idProofNumber,
        guestDetails.address || null,
        guestDetails.organization || null,
        guestDetails.designation || null,
      ]
    );
    const guestId = guestResult.rows[0].guestid;
    
    const bookingNumber = `BK${Date.now().toString(36).toUpperCase()}`;
    
    const bookingResult = await client.query(
      `INSERT INTO bookings (
        bookingid, tenantid, bookingnumber, bookingtype, guestid,
        bookedbyuserid, invitedbyuserid, invitedbydepartment,
        checkindate, checkoutdate, purpose, numberofguests,
        specialrequests, status, totalamount, paymentstatus, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, 'Guest', $3, $4, $4, $5,
        $6, $7, $8, $9, $10, 'Pending', $11, 'Pending', NOW()
      ) RETURNING bookingid, bookingnumber`,
      [
        tenantId,
        bookingNumber,
        guestId,
        defaultUserId,
        bookingDetails.department,
        checkInDate,
        checkOutDate,
        bookingDetails.purpose,
        bookingDetails.numberOfGuests || 1,
        `Invited by: ${bookingDetails.invitedBy}${bookingDetails.invitedByDesignation ? ' (' + bookingDetails.invitedByDesignation + ')' : ''}${bookingDetails.specialRequests ? '. ' + bookingDetails.specialRequests : ''}`,
        totalAmount || 0,
      ]
    );
    
    const bookingId = bookingResult.rows[0].bookingid;
    const returnedBookingNumber = bookingResult.rows[0].bookingnumber;
    
    const roomResult = await client.query(
      `SELECT roomid FROM rooms 
       WHERE hostelid = $1 AND roomtypeid = $2 AND status = 'Available' 
       LIMIT 1`,
      [hostelId, roomTypeId]
    );
    
    if (roomResult.rows.length > 0) {
      const roomId = roomResult.rows[0].roomid;
      await client.query(
        `INSERT INTO bookingrooms (
          bookingroomid, bookingid, roomid, checkindate, checkoutdate,
          dailyrate, totalamount, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'Reserved', NOW()
        )`,
        [bookingId, roomId, checkInDate, checkOutDate, totalAmount / (nights || 1), totalAmount]
      );
    }
    
    await createNotificationsForBooking(
      client, 
      bookingId, 
      returnedBookingNumber, 
      hostelId, 
      `${firstName} ${lastName}`.trim(),
      bookingDetails.purpose || '',
      checkInDate,
      checkOutDate,
      guestDetails.organization || ''
    );
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      bookingId,
      bookingNumber: returnedBookingNumber,
      message: 'Booking request submitted successfully',
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating booking:', error);
    res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client.release();
  }
});

app.post('/api/bookings/bulk', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { hostelId, checkIn, checkOut, purpose, invitedBy, guests } = req.body;
    
    if (!hostelId || !checkIn || !checkOut || !purpose || !invitedBy || !guests || guests.length === 0) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const tenantId = await getTenantId(pool);

    const defaultUserResult = await client.query(
      "SELECT userid FROM users WHERE email = 'admin@nitc.ac.in' LIMIT 1"
    );
    const defaultUserId = defaultUserResult.rows[0]?.userid;

    const createdBookings = [];
    
    for (const guest of guests) {
      const nameParts = guest.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const guestResult = await client.query(
        `INSERT INTO guests (
          guestid, tenantid, firstname, lastname, email, phone, 
          idprooftype, idproofnumber, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, NOW()
        ) RETURNING guestid`,
        [tenantId, firstName, lastName, guest.email, guest.phone, guest.idType, guest.idNumber]
      );
      const guestId = guestResult.rows[0].guestid;
      
      const bookingNumber = `BKB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
      
      const bookingResult = await client.query(
        `INSERT INTO bookings (
          bookingid, tenantid, bookingnumber, bookingtype, guestid,
          bookedbyuserid, invitedbyuserid, checkindate, checkoutdate, 
          purpose, numberofguests, status, paymentstatus, createdat,
          specialrequests
        ) VALUES (
          gen_random_uuid(), $1, $2, 'Guest', $3, $4, $4, $5, $6, $7, 1, 'Pending', 'Pending', NOW(), $8
        ) RETURNING bookingid, bookingnumber`,
        [tenantId, bookingNumber, guestId, defaultUserId, checkIn, checkOut, purpose, `Bulk booking - Invited by: ${invitedBy}`]
      );
      
      const bookingId = bookingResult.rows[0].bookingid;
      const returnedBookingNumber = bookingResult.rows[0].bookingnumber;
      
      await createNotificationsForBooking(
        client, 
        bookingId, 
        returnedBookingNumber, 
        hostelId, 
        `${firstName} ${lastName}`.trim(),
        purpose,
        checkIn,
        checkOut,
        ''
      );
      
      createdBookings.push({
        guestName: guest.name,
        email: guest.email,
        bookingNumber: returnedBookingNumber
      });
    }
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: `Successfully created ${createdBookings.length} booking(s)`,
      bookings: createdBookings
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating bulk booking:', error);
    res.status(500).json({ error: 'Failed to create bulk booking' });
  } finally {
    client.release();
  }
});

// Test users fallback (mirrors .NET backend) — checked before DB lookup
const TEST_USERS: Record<string, { password: string; firstName: string; lastName: string; roles: string[] }> = {
  'admin@nitc.ac.in': { password: 'Admin@123', firstName: 'Admin', lastName: 'User', roles: ['TENANT_ADMIN'] },
  'superadmin@hostelops.in': { password: 'SuperAdmin@123', firstName: 'Super', lastName: 'Admin', roles: ['SUPER_ADMIN'] },
  'hosteladmin@nitc.ac.in': { password: 'Admin@123', firstName: 'Hostel', lastName: 'Admin', roles: ['HOSTEL_ADMIN'] },
  'warden@nitc.ac.in': { password: 'Warden@123', firstName: 'Dr. Suresh', lastName: 'Kumar', roles: ['WARDEN'] },
  'caretaker@nitc.ac.in': { password: 'Caretaker@123', firstName: 'Ravi', lastName: 'Sharma', roles: ['CARETAKER'] },
  'faculty@nitc.ac.in': { password: 'Faculty@123', firstName: 'Dr. Priya', lastName: 'Nair', roles: ['DEPT_HEAD'] },
};

app.post(['/api/auth/login', '/api/v1/auth/login'], async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Check test users first (for development/bootstrap convenience)
    const testUser = TEST_USERS[email.toLowerCase()];
    if (testUser && password === testUser.password) {
      // Try to find the real user in DB to get their actual ID
      const dbUser = await pool.query(
        'SELECT userid, tenantid, hostelid FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email]
      );
      const userId = dbUser.rows[0]?.userid || '00000000-0000-0000-0000-000000000000';
      const tenantId = dbUser.rows[0]?.tenantid || null;
      const hostelId = dbUser.rows[0]?.hostelid || null;

      const hostelResult = hostelId ? await pool.query('SELECT hostelname FROM hostels WHERE hostelid = $1', [hostelId]) : null;

      const jwtPayload = {
        sub: userId,
        email: email.toLowerCase(),
        roles: testUser.roles,
        tenant_id: tenantId,
        hostel_id: hostelId || undefined,
        org_code: 'nitc',
      };

      return res.json({
        success: true,
        data: {
          accessToken: signAccessToken(jwtPayload),
          refreshToken: signRefreshToken(jwtPayload),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          user: {
            id: userId,
            email: email.toLowerCase(),
            firstName: testUser.firstName,
            lastName: testUser.lastName,
            displayName: `${testUser.firstName} ${testUser.lastName}`,
            department: '',
            designation: '',
            hostelId,
            hostelName: hostelResult?.rows[0]?.hostelname || null,
            isActive: true,
            roles: testUser.roles,
          },
        },
      });
    }

    const userResult = await pool.query(
      `SELECT u.userid, u.email, u.firstname, u.lastname, u.phone,
              u.department, u.designation, u.isactive, u.hostelid,
              u.passwordhash, u.tenantid,
              h.hostelname,
              t.tenantcode
       FROM users u
       LEFT JOIN hostels h ON u.hostelid = h.hostelid
       LEFT JOIN tenants t ON u.tenantid = t.tenantid
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = userResult.rows[0];

    if (!user.isactive) {
      return res.status(401).json({ error: 'Account is inactive. Please contact administrator.' });
    }

    // Password validation with legacy plaintext migration
    const storedHash = user.passwordhash || '';
    if (storedHash.startsWith('$2')) {
      // Proper bcrypt hash
      const valid = await bcrypt.compare(password, storedHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
    } else if (storedHash === 'dev-mode-no-password' || storedHash === '') {
      // Dev-mode or empty password — accept any password and hash it
      const newHash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE users SET passwordhash = $1 WHERE userid = $2', [newHash, user.userid]);
    } else {
      // Legacy plaintext password
      if (password !== storedHash) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      // Re-hash for future logins
      const newHash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE users SET passwordhash = $1 WHERE userid = $2', [newHash, user.userid]);
    }

    const rolesResult = await pool.query(
      `SELECT r.rolename
       FROM userroles ur
       JOIN roles r ON ur.roleid = r.roleid
       WHERE ur.userid = $1`,
      [user.userid]
    );

    const roles = rolesResult.rows.map(r => r.rolename.toUpperCase().replace(/\s+/g, '_'));
    const finalRoles = roles.length > 0 ? roles : ['STAFF'];

    const jwtPayload = {
      sub: user.userid,
      email: user.email,
      roles: finalRoles,
      tenant_id: user.tenantid,
      hostel_id: user.hostelid || undefined,
      org_code: (user.tenantcode || 'nitc').toLowerCase(),
    };

    const accessToken = signAccessToken(jwtPayload);
    const refreshToken = signRefreshToken(jwtPayload);

    const userData = {
      id: user.userid,
      email: user.email,
      firstName: user.firstname,
      lastName: user.lastname,
      displayName: `${user.firstname || ''} ${user.lastname || ''}`.trim(),
      phone: user.phone,
      department: user.department,
      designation: user.designation,
      hostelId: user.hostelid,
      hostelName: user.hostelname,
      isActive: user.isactive,
      roles: finalRoles,
    };

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        user: userData,
      },
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/notifications', async (req, res) => {
  try {
    const userId = req.query.userId as string;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    const result = await pool.query(`
      SELECT 
        n.notificationid as id,
        n.subject as title,
        n.body as message,
        LOWER(n.referencetype) as type,
        n.referenceid as bookingid,
        n.readat,
        n.createdat,
        n.status,
        b.bookingnumber
      FROM notifications n
      LEFT JOIN bookings b ON n.referenceid = b.bookingid
      WHERE n.recipientuserid = $1
      ORDER BY n.createdat DESC
      LIMIT 20
    `, [userId]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.patch('/api/notifications/:id/read', async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET readat = NOW() WHERE notificationid = $1',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

app.patch('/api/notifications/mark-all-read', async (req, res) => {
  try {
    const { userId } = req.body;
    await pool.query(
      'UPDATE notifications SET readat = NOW() WHERE recipientuserid = $1 AND readat IS NULL',
      [userId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

app.get('/api/notification-templates', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        templateid as id,
        templatecode as code,
        templatename as name,
        channel,
        subject,
        body,
        isactive as active
      FROM notificationtemplates
      ORDER BY templatecode
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching notification templates:', error);
    res.status(500).json({ error: 'Failed to fetch notification templates' });
  }
});

app.put('/api/notification-templates/:id', async (req, res) => {
  try {
    const { name, subject, body, active } = req.body;
    const result = await pool.query(`
      UPDATE notificationtemplates 
      SET templatename = $1, subject = $2, body = $3, isactive = $4, updatedat = NOW()
      WHERE templateid = $5
      RETURNING templateid as id, templatecode as code, templatename as name, channel, subject, body, isactive as active
    `, [name, subject, body, active, req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating notification template:', error);
    res.status(500).json({ error: 'Failed to update notification template' });
  }
});

async function createNotificationsForBooking(client: any, bookingId: string, bookingNumber: string, hostelId: number, guestName: string, purpose: string = '', checkInDate: string = '', checkOutDate: string = '', organization: string = '') {
  try {
    const tenantId = await getTenantId(pool);
    
    const templateResult = await client.query(
      "SELECT * FROM notificationtemplates WHERE templatecode = 'APPROVAL_REQUIRED' AND isactive = true LIMIT 1"
    );
    const template = templateResult.rows[0];
    
    const usersResult = await client.query(`
      SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, r.rolename
      FROM users u
      JOIN userroles ur ON u.userid = ur.userid
      JOIN roles r ON ur.roleid = r.roleid
      WHERE u.hostelid = $1 
        AND u.isactive = true
        AND r.rolename IN ('Hostel Admin', 'Warden', 'Caretaker', 'Super Admin')
    `, [hostelId]);
    
    for (const user of usersResult.rows) {
      let subject = template?.subject || 'Approval Required - Booking {{BookingNumber}}';
      let body = template?.body || 'A new booking {{BookingNumber}} for {{GuestName}} requires your approval.';
      
      const approverName = `${user.firstname || ''} ${user.lastname || ''}`.trim();
      subject = subject.replace(/\{\{BookingNumber\}\}/g, bookingNumber);
      body = body
        .replace(/\{\{BookingNumber\}\}/g, bookingNumber)
        .replace(/\{\{GuestName\}\}/g, guestName)
        .replace(/\{\{ApproverName\}\}/g, approverName)
        .replace(/\{\{Purpose\}\}/g, purpose || 'Not specified')
        .replace(/\{\{Organization\}\}/g, organization || 'Not specified')
        .replace(/\{\{CheckInDate\}\}/g, checkInDate ? new Date(checkInDate).toLocaleDateString() : '')
        .replace(/\{\{CheckOutDate\}\}/g, checkOutDate ? new Date(checkOutDate).toLocaleDateString() : '');
      
      await client.query(`
        INSERT INTO notifications (
          notificationid, tenantid, templateid, channel, recipientuserid, recipientemail,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, 'InApp', $3, $4,
          $5, $6, 'Booking', $7, 'Sent', NOW()
        )
      `, [
        tenantId,
        template?.templateid || null,
        user.userid,
        user.email,
        subject,
        body,
        bookingId
      ]);
    }
    
    console.log(`Created ${usersResult.rows.length} notifications for booking ${bookingNumber}`);
  } catch (error) {
    console.error('Error creating notifications:', error);
  }
}

app.get('/api/payment/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token || token.length !== 64) {
      return res.status(400).json({ error: 'Invalid payment token' });
    }
    
    const result = await pool.query(`
      SELECT b.*, g.firstname, g.lastname, g.email, g.phone
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      WHERE b.paymenttoken = $1 AND b.status = 'PaymentPending'
    `, [token]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment link not found or expired' });
    }
    
    const booking = result.rows[0];
    
    if (booking.paymentlinkexpiry && new Date(booking.paymentlinkexpiry) < new Date()) {
      return res.status(410).json({ error: 'Payment link has expired' });
    }
    
    res.json({
      bookingNumber: booking.bookingnumber,
      guestName: `${booking.firstname || ''} ${booking.lastname || ''}`.trim(),
      email: booking.email,
      checkInDate: booking.checkindate,
      checkOutDate: booking.checkoutdate,
      totalAmount: booking.totalamount,
      paidAmount: booking.paidamount,
      dueAmount: booking.totalamount - (booking.paidamount || 0),
      expiresAt: booking.paymentlinkexpiry,
    });
  } catch (error) {
    console.error('Error fetching payment details:', error);
    res.status(500).json({ error: 'Failed to fetch payment details' });
  }
});

app.post('/api/payment/:token/process', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { token } = req.params;
    const { paymentMethod, transactionId } = req.body;
    
    if (!token || token.length !== 64) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid payment token' });
    }
    
    const bookingResult = await client.query(`
      SELECT * FROM bookings 
      WHERE paymenttoken = $1 AND status = 'PaymentPending'
    `, [token]);
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment link not found or already processed' });
    }
    
    const booking = bookingResult.rows[0];
    
    if (booking.paymentlinkexpiry && new Date(booking.paymentlinkexpiry) < new Date()) {
      await client.query('ROLLBACK');
      return res.status(410).json({ error: 'Payment link has expired' });
    }
    
    const tenantId = await getTenantId(pool);

    const paymentNumber = `PAY-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;
    
    await client.query(`
      INSERT INTO payments (
        paymentid, tenantid, bookingid, paymentnumber, amount, paymentmethod, 
        paymenttype, transactionid, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, $5, 'Full', $6, 'Completed', NOW()
      )
    `, [tenantId, booking.bookingid, paymentNumber, booking.totalamount, paymentMethod || 'Online', transactionId || paymentNumber]);
    
    await client.query(`
      UPDATE bookings 
      SET status = 'Confirmed', 
          paidamount = totalamount,
          paymentstatus = 'Completed',
          paymentcompletedat = NOW(),
          paymenttoken = NULL,
          updatedat = NOW()
      WHERE bookingid = $1
    `, [booking.bookingid]);
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: 'Payment processed successfully. Your booking is now confirmed!',
      paymentNumber,
      bookingNumber: booking.bookingnumber,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error processing payment:', error);
    res.status(500).json({ error: 'Failed to process payment' });
  } finally {
    client.release();
  }
});

// Demo bookings endpoint for testing - DEVELOPMENT ONLY
app.get('/api/public/demo-bookings', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not available' });
  }
  
  try {
    const result = await pool.query(`
      SELECT 
        b.bookingnumber,
        g.email as guestemail,
        g.firstname || ' ' || g.lastname as guestname,
        b.status,
        h.hostelname
      FROM bookings b
      JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      ORDER BY b.createdat DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching demo bookings:', error);
    res.status(500).json({ error: 'Failed to fetch demo bookings' });
  }
});

// Public booking status endpoint - no authentication required
app.get('/api/public/booking-status', async (req, res) => {
  try {
    const { email, bookingId } = req.query;
    
    if (!email || !bookingId) {
      return res.status(400).json({ error: 'Email and booking ID are required' });
    }
    
    // Find booking by email and booking number or booking ID
    const bookingResult = await pool.query(`
      SELECT DISTINCT ON (b.bookingid)
        b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
        b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
        g.firstname as guest_firstname, g.lastname as guest_lastname,
        g.email as guest_email, g.phone as guest_phone,
        h.hostelname,
        u.firstname || ' ' || u.lastname as invitedby,
        STRING_AGG(DISTINCT r.roomnumber, ', ') as roomnumbers
      FROM bookings b
      JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN users u ON b.invitedbyuserid = u.userid
      WHERE LOWER(g.email) = LOWER($1)
        AND (b.bookingnumber = $2 OR b.bookingid::text = $2)
      GROUP BY b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
        b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
        g.firstname, g.lastname, g.email, g.phone, h.hostelname, u.firstname, u.lastname
    `, [email, bookingId]);
    
    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ error: 'No booking found with the provided email and booking ID' });
    }
    
    const booking = bookingResult.rows[0];
    
    // Get payment details
    const paymentResult = await pool.query(`
      SELECT paymentnumber, amount, paymentmethod, gatewayname, gatewaypaymentid,
             status, receiptnumber, receipturl, completedat
      FROM payments
      WHERE bookingid = $1
      ORDER BY createdat DESC
      LIMIT 1
    `, [booking.bookingid]);
    const payment = paymentResult.rows[0] || null;
    
    // Get room details
    const roomResult = await pool.query(`
      SELECT r.roomnumber, r.floornumber, rt.typename as roomtype, br.dailyrate, br.totalamount
      FROM bookingrooms br
      JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE br.bookingid = $1
    `, [booking.bookingid]);
    const rooms = roomResult.rows;
    
    // Get approval history for this booking
    const approvalResult = await pool.query(`
      SELECT 
        ah.levelorder as approvallevel,
        ah.action as status,
        ah.comments as remarks,
        ah.actionat as approvedat,
        u.firstname || ' ' || u.lastname as approvedby
      FROM approvalhistory ah
      LEFT JOIN users u ON ah.approveruserid = u.userid
      WHERE ah.bookingid = $1
      ORDER BY ah.levelorder
    `, [booking.bookingid]);
    
    // Build approval steps array
    const levelNames = ['Inviting Staff', 'Reporting Authority', 'Hostel Administration'];
    const approvalSteps = [];
    
    for (let level = 1; level <= 3; level++) {
      const approval = approvalResult.rows.find(a => a.approvallevel === level);
      
      let stepStatus: string;
      if (approval) {
        stepStatus = approval.status?.toLowerCase() === 'approve' ? 'approved' : 
                     approval.status?.toLowerCase() === 'reject' ? 'rejected' : 
                     approval.status?.toLowerCase() || 'pending';
      } else {
        // Check if previous levels are approved
        const prevApproved = approvalResult.rows
          .filter(a => a.approvallevel < level)
          .every(a => a.status?.toLowerCase() === 'approve' || a.status?.toLowerCase() === 'approved');
        
        if (level === 1 && !approval) {
          stepStatus = 'pending';
        } else if (prevApproved && approvalResult.rows.length >= level - 1) {
          stepStatus = 'pending';
        } else {
          stepStatus = 'waiting';
        }
      }
      
      approvalSteps.push({
        level,
        name: levelNames[level - 1],
        status: stepStatus,
        approvedBy: approval?.approvedby || undefined,
        approvedAt: approval?.approvedat || undefined,
        remarks: approval?.remarks || undefined,
      });
    }
    
    res.json({
      bookingid: booking.bookingid,
      bookingnumber: booking.bookingnumber,
      guestname: `${booking.guest_firstname} ${booking.guest_lastname}`,
      guestemail: booking.guest_email,
      guestphone: booking.guest_phone,
      hostelname: booking.hostelname || 'Not assigned',
      roomnumbers: booking.roomnumbers,
      checkindate: booking.checkindate,
      checkoutdate: booking.checkoutdate,
      numberofguests: booking.numberofguests,
      totalamount: booking.totalamount,
      status: booking.status,
      paymentstatus: booking.paymentstatus,
      purpose: booking.purpose,
      invitedby: booking.invitedby || 'Staff',
      createdat: booking.createdat,
      approvalSteps,
      rooms: rooms.map(r => ({
        roomnumber: r.roomnumber,
        floor: r.floornumber,
        roomtype: r.roomtype,
        dailyrate: r.dailyrate,
        totalamount: r.totalamount,
      })),
      payment: payment ? {
        paymentnumber: payment.paymentnumber,
        amount: payment.amount,
        method: payment.paymentmethod,
        gateway: payment.gatewayname,
        transactionid: payment.gatewaypaymentid,
        status: payment.status,
        receiptnumber: payment.receiptnumber,
        receipturl: payment.receipturl,
        completedat: payment.completedat,
      } : null,
    });
  } catch (error) {
    console.error('Error fetching public booking status:', error);
    res.status(500).json({ error: 'Failed to retrieve booking status' });
  }
});

// =============================================================================
// CONFIG / TENANT ENDPOINTS
// =============================================================================

// GET /api/v1/config/tenant - Get current tenant info
app.get(['/api/v1/config/tenant', '/api/config/tenant'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const result = await pool.query(
      `SELECT tenantid, tenantcode, tenantname, subdomain, domain, logourl,
              primarycolor, secondarycolor, contactemail, contactphone,
              address, isactive
       FROM tenants WHERE tenantid = $1`,
      [tenantId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }
    const t = result.rows[0];
    res.json({
      success: true,
      data: {
        id: t.tenantid,
        code: t.tenantcode,
        name: t.tenantname,
        subdomain: t.subdomain,
        domain: t.domain || null,
        logoUrl: t.logourl || null,
        primaryColor: t.primarycolor || null,
        secondaryColor: t.secondarycolor || null,
        contactEmail: t.contactemail || null,
        contactPhone: t.contactphone || null,
        address: t.address || null,
        isActive: t.isactive,
      },
    });
  } catch (error) {
    console.error('Error fetching tenant info:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tenant info' });
  }
});

// PUT /api/v1/config/tenant - Update tenant info
app.put(['/api/v1/config/tenant', '/api/config/tenant'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { name, contactEmail, contactPhone, address, logoUrl, primaryColor, secondaryColor } = req.body;

    // Build dynamic SET clause
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (name !== undefined) { sets.push(`tenantname = $${idx++}`); params.push(name); }
    if (contactEmail !== undefined) { sets.push(`contactemail = $${idx++}`); params.push(contactEmail); }
    if (contactPhone !== undefined) { sets.push(`contactphone = $${idx++}`); params.push(contactPhone); }
    if (address !== undefined) { sets.push(`address = $${idx++}`); params.push(address); }
    if (logoUrl !== undefined) { sets.push(`logourl = $${idx++}`); params.push(logoUrl || null); }
    if (primaryColor !== undefined) { sets.push(`primarycolor = $${idx++}`); params.push(primaryColor); }
    if (secondaryColor !== undefined) { sets.push(`secondarycolor = $${idx++}`); params.push(secondaryColor); }

    if (sets.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    sets.push(`updatedat = NOW()`);
    params.push(tenantId);

    const result = await pool.query(
      `UPDATE tenants SET ${sets.join(', ')} WHERE tenantid = $${idx}
       RETURNING tenantid, tenantcode, tenantname, subdomain, domain, logourl,
                 primarycolor, secondarycolor, contactemail, contactphone,
                 address, isactive`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const t = result.rows[0];
    res.json({
      success: true,
      data: {
        id: t.tenantid,
        code: t.tenantcode,
        name: t.tenantname,
        subdomain: t.subdomain,
        domain: t.domain || null,
        logoUrl: t.logourl || null,
        primaryColor: t.primarycolor || null,
        secondaryColor: t.secondarycolor || null,
        contactEmail: t.contactemail || null,
        contactPhone: t.contactphone || null,
        address: t.address || null,
        isActive: t.isactive,
      },
    });
  } catch (error) {
    console.error('Error updating tenant info:', error);
    res.status(500).json({ success: false, message: 'Failed to update tenant info' });
  }
});

// =============================================================================
// SUPERADMIN ENDPOINTS (also handle /api paths for compatibility)
// =============================================================================

// Get all tenants (SuperAdmin)
app.get(['/api/v1/superadmin/tenants', '/api/superadmin/tenants'], async (req, res) => {
  try {
    const tenantsResult = await pool.query(`
      SELECT 
        t.tenantid as id,
        t.tenantname as name,
        t.tenantcode as code,
        t.subdomain,
        t.contactemail,
        t.isactive,
        t.createdat,
        (SELECT COUNT(*) FROM users u WHERE u.tenantid = t.tenantid) as usercount,
        (SELECT COUNT(*) FROM hostels h WHERE h.tenantid = t.tenantid) as hostelcount,
        (SELECT COUNT(*) FROM bookings b WHERE b.tenantid = t.tenantid) as bookingcount
      FROM tenants t
      ORDER BY t.tenantname
    `);

    const tenants = tenantsResult.rows.map(t => ({
      id: t.id,
      name: t.name,
      code: t.code,
      subdomain: t.subdomain,
      domain: t.subdomain, // Use subdomain as domain for backwards compatibility
      contactEmail: t.contactemail,
      userCount: parseInt(t.usercount) || 0,
      hostelCount: parseInt(t.hostelcount) || 0,
      bookingCount: parseInt(t.bookingcount) || 0,
      isActive: t.isactive,
      createdAt: t.createdat,
    }));

    res.json({
      success: true,
      data: tenants,
      message: 'Tenants retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching tenants:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tenants' });
  }
});

// Get global analytics (SuperAdmin)
app.get(['/api/v1/superadmin/analytics', '/api/superadmin/analytics'], async (req, res) => {
  try {
    // Get counts
    const tenantsCount = await pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE isactive = true) as active FROM tenants');
    const usersCount = await pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE isactive = true) as active FROM users');
    const bookingsCount = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status IN ('Confirmed', 'CheckedIn')) as active
      FROM bookings
    `);
    
    // Get revenue
    const revenue = await pool.query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(amount) FILTER (WHERE createdat >= date_trunc('month', CURRENT_DATE)), 0) as monthly
      FROM payments 
      WHERE status = 'Completed'
    `);

    // Get bookings by status
    const bookingsByStatus = await pool.query(`
      SELECT status, COUNT(*) as count
      FROM bookings
      GROUP BY status
    `);

    // Get users by role
    const usersByRole = await pool.query(`
      SELECT r.rolename, COUNT(ur.userid) as count
      FROM roles r
      LEFT JOIN userroles ur ON r.roleid = ur.roleid
      GROUP BY r.rolename
    `);

    // Get revenue by tenant
    const revenueByTenant = await pool.query(`
      SELECT 
        t.tenantid,
        t.tenantname as tenantname,
        COALESCE(SUM(p.amount), 0) as revenue,
        COUNT(DISTINCT b.bookingid) as bookingcount
      FROM tenants t
      LEFT JOIN bookings b ON b.tenantid = t.tenantid
      LEFT JOIN payments p ON p.bookingid = b.bookingid AND p.status = 'Completed'
      GROUP BY t.tenantid, t.tenantname
      ORDER BY revenue DESC
      LIMIT 10
    `);

    // Get daily trend (last 30 days)
    const dailyTrend = await pool.query(`
      SELECT 
        date_trunc('day', createdat)::date as date,
        COUNT(*) as newbookings,
        COALESCE(SUM(totalamount), 0) as revenue
      FROM bookings
      WHERE createdat >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY date_trunc('day', createdat)
      ORDER BY date
    `);

    const analytics = {
      totalTenants: parseInt(tenantsCount.rows[0]?.total) || 0,
      activeTenants: parseInt(tenantsCount.rows[0]?.active) || 0,
      totalUsers: parseInt(usersCount.rows[0]?.total) || 0,
      activeUsers: parseInt(usersCount.rows[0]?.active) || 0,
      totalBookings: parseInt(bookingsCount.rows[0]?.total) || 0,
      activeBookings: parseInt(bookingsCount.rows[0]?.active) || 0,
      totalRevenue: parseFloat(revenue.rows[0]?.total) || 0,
      monthlyRevenue: parseFloat(revenue.rows[0]?.monthly) || 0,
      bookingsByStatus: bookingsByStatus.rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.status || 'Unknown'] = parseInt(row.count) || 0;
        return acc;
      }, {}),
      usersByRole: usersByRole.rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.rolename || 'Unknown'] = parseInt(row.count) || 0;
        return acc;
      }, {}),
      revenueByTenant: revenueByTenant.rows.map((row: any) => ({
        tenantId: row.tenantid,
        tenantName: row.tenantname,
        revenue: parseFloat(row.revenue) || 0,
        bookingCount: parseInt(row.bookingcount) || 0,
      })),
      dailyTrend: dailyTrend.rows.map((row: any) => ({
        date: row.date,
        newBookings: parseInt(row.newbookings) || 0,
        revenue: parseFloat(row.revenue) || 0,
      })),
    };

    res.json({
      success: true,
      data: analytics,
      message: 'Analytics retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch analytics' });
  }
});

// Get all users across tenants (SuperAdmin)
app.get(['/api/v1/superadmin/users', '/api/superadmin/users'], async (req, res) => {
  try {
    const { searchTerm, tenantId, role, isActive, page = '1', pageSize = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const pageSizeNum = parseInt(pageSize as string) || 20;
    const offset = (pageNum - 1) * pageSizeNum;

    let whereConditions: string[] = [];
    let params: any[] = [];
    let paramIndex = 1;

    if (searchTerm) {
      whereConditions.push(`(
        LOWER(u.email) LIKE LOWER($${paramIndex}) OR
        LOWER(u.firstname) LIKE LOWER($${paramIndex}) OR
        LOWER(u.lastname) LIKE LOWER($${paramIndex}) OR
        LOWER(u.department) LIKE LOWER($${paramIndex})
      )`);
      params.push(`%${searchTerm}%`);
      paramIndex++;
    }

    if (tenantId) {
      whereConditions.push(`u.tenantid = $${paramIndex}`);
      params.push(tenantId);
      paramIndex++;
    }

    if (role) {
      whereConditions.push(`EXISTS (
        SELECT 1 FROM userroles ur 
        JOIN roles r ON ur.roleid = r.roleid 
        WHERE ur.userid = u.userid AND r.rolename = $${paramIndex}
      )`);
      params.push(role);
      paramIndex++;
    }

    if (isActive === 'true') {
      whereConditions.push(`u.isactive = true`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM users u ${whereClause}`,
      params
    );
    const totalCount = parseInt(countResult.rows[0]?.total) || 0;

    // Get users with pagination
    const usersResult = await pool.query(`
      SELECT 
        u.userid as id,
        u.email,
        u.firstname,
        u.lastname,
        u.phone,
        u.department,
        u.isactive,
        u.lastloginat,
        u.tenantid,
        t.tenantname as tenantname,
        ARRAY_AGG(r.rolename) FILTER (WHERE r.rolename IS NOT NULL) as roles
      FROM users u
      LEFT JOIN tenants t ON u.tenantid = t.tenantid
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      ${whereClause}
      GROUP BY u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, 
               u.isactive, u.lastloginat, u.tenantid, t.tenantname
      ORDER BY u.firstname, u.lastname
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...params, pageSizeNum, offset]);

    const users = usersResult.rows.map(u => ({
      id: u.id,
      email: u.email,
      firstName: u.firstname,
      lastName: u.lastname,
      fullName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
      phone: u.phone,
      department: u.department,
      isActive: u.isactive,
      lastLoginAt: u.lastloginat,
      tenantId: u.tenantid,
      tenantName: u.tenantname,
      roles: u.roles || [],
      canImpersonate: !(u.roles || []).includes('Super Admin'),
    }));

    res.json({
      success: true,
      data: {
        items: users,
        page: pageNum,
        pageSize: pageSizeNum,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSizeNum),
        hasNextPage: pageNum * pageSizeNum < totalCount,
        hasPreviousPage: pageNum > 1,
      },
      message: 'Users retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

// Start impersonation (SuperAdmin) - placeholder, returns mock response
app.post(['/api/v1/superadmin/impersonate', '/api/superadmin/impersonate'], async (req, res) => {
  try {
    const { targetUserId, mode } = req.body;
    
    // Get target user
    const userResult = await pool.query(`
      SELECT u.*, t.tenantname as tenantname,
             ARRAY_AGG(r.rolename) FILTER (WHERE r.rolename IS NOT NULL) as roles
      FROM users u
      LEFT JOIN tenants t ON u.tenantid = t.tenantid
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      WHERE u.userid = $1
      GROUP BY u.userid, t.tenantname
    `, [targetUserId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = userResult.rows[0];
    
    res.json({
      success: true,
      data: {
        session: {
          id: `session-${Date.now()}`,
          adminUserId: 'admin-user-id',
          adminUserName: 'SuperAdmin',
          targetUserId: user.userid,
          targetUserName: `${user.firstname} ${user.lastname}`.trim(),
          targetUserEmail: user.email,
          targetUserRoles: user.roles || [],
          targetTenantId: user.tenantid,
          targetTenantName: user.tenantname,
          mode: mode || 'view_only',
          startedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          isActive: true,
          remainingMinutes: 60,
        },
        impersonatedUser: {
          id: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          roles: user.roles || [],
          tenantId: user.tenantid,
        },
        accessToken: signAccessToken({
          sub: user.userid,
          email: user.email,
          roles: (user.roles || []).map((r: string) => r.toUpperCase().replace(/\s+/g, '_')),
          tenant_id: user.tenantid,
          org_code: 'nitc',
        }),
        refreshToken: signRefreshToken({
          sub: user.userid,
          email: user.email,
          roles: (user.roles || []).map((r: string) => r.toUpperCase().replace(/\s+/g, '_')),
          tenant_id: user.tenantid,
          org_code: 'nitc',
        }),
      },
      message: 'Impersonation started successfully',
    });
  } catch (error) {
    console.error('Error starting impersonation:', error);
    res.status(500).json({ success: false, message: 'Failed to start impersonation' });
  }
});

// End impersonation (SuperAdmin)
app.post(['/api/v1/superadmin/impersonate/end', '/api/superadmin/impersonate/end'], async (req, res) => {
  res.json({
    success: true,
    data: null,
    message: 'Impersonation ended successfully',
  });
});

// Start server immediately to satisfy deployment health checks
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Serve static files from frontend build in production
const frontendDistPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendDistPath));

// Handle client-side routing - serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/objects') && !req.path.startsWith('/health')) {
    res.sendFile(path.join(frontendDistPath, 'index.html'), (err) => {
      if (err) {
        res.status(200).send('<!DOCTYPE html><html><head><title>NITC Hostels</title></head><body><h1>Loading...</h1></body></html>');
      }
    });
  }
});
