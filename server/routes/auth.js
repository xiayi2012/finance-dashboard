import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readDB, writeDB, JWT_SECRET } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: '用户名和密码不能为空' });
        }
        if (username.length < 3 || password.length < 6) {
            return res.status(400).json({ error: '用户名至少3位，密码至少6位' });
        }
        const db = readDB();
        if (db.users.find(u => u.username === username)) {
            return res.status(400).json({ error: '用户名已存在' });
        }
        const hashed = await bcrypt.hash(password, 10);
        const user = { id: Date.now(), username, password: hashed, created_at: new Date().toISOString() };
        db.users.push(user);
        writeDB(db);
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });
        res.json({ token, user: { id: user.id, username: user.username }, message: '注册成功' });
    } catch (err) {
        res.status(500).json({ error: '注册失败: ' + err.message });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: '用户名和密码不能为空' });
        }
        const db = readDB();
        const user = db.users.find(u => u.username === username);
        if (!user) {
            return res.status(401).json({ error: '用户名或密码错误' });
        }
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).json({ error: '用户名或密码错误' });
        }
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });
        res.json({ token, user: { id: user.id, username: user.username } });
    } catch (err) {
        res.status(500).json({ error: '登录失败: ' + err.message });
    }
});

router.post('/logout', (req, res) => {
    res.json({ message: '已退出登录' });
});

router.get('/me', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: '未登录' });
    }
    try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        const db = readDB();
        const user = db.users.find(u => u.id === decoded.userId);
        if (!user) {
            return res.status(401).json({ error: '用户不存在' });
        }
        res.json({ user: { id: user.id, username: user.username, created_at: user.created_at } });
    } catch {
        return res.status(401).json({ error: '无效的令牌' });
    }
});

export default router;