import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { registerObjectStorageRoutes } from './replit_integrations/object_storage';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

registerObjectStorageRoutes(app);

app.get('/api/hostels', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM hostels WHERE isactive = true ORDER BY hostelname');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching hostels:', error);
    res.status(500).json({ error: 'Failed to fetch hostels' });
  }
});

app.get('/api/hostels/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM hostels WHERE hostelid = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Hostel not found' });
    }
    res.json(result.rows[0]);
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
    const tenantResult = await pool.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;
    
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
    
    const tenantResult = await client.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;
    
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
          tariff, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, 'Reserved', NOW()
        )`,
        [bookingId, roomId, checkInDate, checkOutDate, totalAmount / (nights || 1)]
      );
    }
    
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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API Server running on port ${PORT}`);
});
