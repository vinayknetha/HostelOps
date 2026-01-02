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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API Server running on port ${PORT}`);
});
