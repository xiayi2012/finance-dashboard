import express from 'express';
import cors from 'cors';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import authRoutes from './routes/auth.js';
import financesRoutes from './routes/finances.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'finance-dashboard-secret-key-2024';

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/finances', financesRoutes);

app.use(express.static(path.join(__dirname, '..')));

app.get('/', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
        try {
            jwt.verify(token, JWT_SECRET);
            return res.sendFile(path.join(__dirname, '..', 'index.html'));
        } catch {}
    }
    res.sendFile(path.join(__dirname, '..', 'login.html'));
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    const localIP = getLocalIP();
    console.log(`✅ 服务器已启动`);
    console.log(`   本地访问: http://localhost:${PORT}`);
    console.log(`   局域网访问: http://${localIP}:${PORT}`);
});

function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}