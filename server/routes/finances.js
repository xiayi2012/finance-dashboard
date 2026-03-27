import express from 'express';
import { readDB, writeDB, authMiddleware } from '../middleware/auth.js';

const router = express.Router();
router.use(authMiddleware);

router.get('/:month', (req, res) => {
    try {
        const { month } = req.params;
        const db = readDB();
        const rows = db.finances.filter(f => f.user_id === req.userId && f.month === month);
        const result = { incomes: [], expenses: [], loans: [], borrowings: [], budgets: {} };
        rows.forEach(row => {
            if (row.type === 'budget') {
                result.budgets = row.data;
            } else {
                result[row.type + 's'].push(row.data);
            }
        });
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: '获取数据失败: ' + err.message });
    }
});

router.post('/:month', (req, res) => {
    try {
        const { month } = req.params;
        const { type, data } = req.body;
        if (!['income', 'expense', 'loan', 'borrowing', 'budget'].includes(type)) {
            return res.status(400).json({ error: '无效的数据类型' });
        }
        const db = readDB();
        if (type === 'budget') {
            db.finances = db.finances.filter(f => !(f.user_id === req.userId && f.month === month && f.type === 'budget'));
            db.finances.push({ id: Date.now().toString(), user_id: req.userId, type, data, month });
        } else {
            db.finances.push({ id: Date.now().toString(), user_id: req.userId, type, data, month });
        }
        writeDB(db);
        res.json({ message: '保存成功' });
    } catch (err) {
        res.status(500).json({ error: '保存失败: ' + err.message });
    }
});

router.put('/:type/:id', (req, res) => {
    try {
        const { type, id } = req.params;
        const { data, month } = req.body;
        if (!['income', 'expense', 'loan', 'borrowing', 'budget'].includes(type)) {
            return res.status(400).json({ error: '无效的数据类型' });
        }
        const db = readDB();
        const idx = db.finances.findIndex(f => f.user_id === req.userId && f.type === type && f.data && f.data.id === id);
        if (idx < 0) {
            return res.status(404).json({ error: '记录不存在' });
        }
        db.finances[idx].data = data;
        if (month) db.finances[idx].month = month;
        writeDB(db);
        res.json({ message: '更新成功' });
    } catch (err) {
        res.status(500).json({ error: '更新失败: ' + err.message });
    }
});

router.delete('/:type/:id', (req, res) => {
    try {
        const { type, id } = req.params;
        if (!['income', 'expense', 'loan', 'borrowing'].includes(type)) {
            return res.status(400).json({ error: '无效的数据类型' });
        }
        const db = readDB();
        const initialLength = db.finances.length;
        db.finances = db.finances.filter(f => !(f.user_id === req.userId && f.type === type && f.data && f.data.id === id));
        if (db.finances.length === initialLength) {
            return res.status(404).json({ error: '记录不存在' });
        }
        writeDB(db);
        res.json({ message: '删除成功' });
    } catch (err) {
        res.status(500).json({ error: '删除失败: ' + err.message });
    }
});

export default router;