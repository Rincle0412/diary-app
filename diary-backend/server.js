const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;
const SALT_ROUNDS = 10;

// ミドルウェアの設定
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// MySQLのコネクションプール
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// --- APIエンドポイント ---

// 1. 日記一覧を取得するAPI (GET)
app.get('/api/entries', async (req, res) => {
  const { user_id } = req.query;
  if (!user_id) return res.status(400).json({ error: 'user_id が必要です。' });

  try {
    const [rows] = await pool.query('SELECT * FROM diary_entries WHERE user_id = ? ORDER BY entry_date ASC', [user_id]);
    res.json(rows);
  } catch (error) {
    console.error('データベースの取得エラー:', error);
    res.status(500).json({ error: 'データの取得に失敗しました' });
  }
});

// 2. 日記を新しく保存するAPI (POST)
app.post('/api/entries', async (req, res) => {
  const { entry_date, title, content, user_id } = req.body;

  if (!title || !content || !user_id) {
    return res.status(400).json({ error: '題名と本文は必須です。' });
  }

  try {
    const query = 'INSERT INTO diary_entries (entry_date, title, content, user_id) VALUES (?, ?, ?, ?)';
    const [result] = await pool.query(query, [entry_date, title, content, user_id]);

    res.status(201).json({
      message: '記録を保存しました。',
      insertedId: result.insertId
    });

    console.log(`[成功] 新しいページが追加されました: ID ${result.insertId}`);

  } catch (error) {
    console.error('データベースの保存エラー:', error);
    res.status(500).json({ error: 'データの保存に失敗しました' });
  }
});

// 3. 日記を消去するAPI (DELETE)
app.delete('/api/entries/:id', async (req, res) => {
  const entryId = req.params.id;
  const { user_id } = req.query;

  if (!user_id) return res.status(400).json({ error: 'user_id が必要です。' });

  try {
    const query = 'DELETE FROM diary_entries WHERE id = ? AND user_id = ?';
    const [result] = await pool.query(query, [entryId, user_id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '指定された記録が存在しません。' });
    }

    res.json({ message: '記録を削除しました。' });
    console.log(`[消去] ページが破棄されました: ID ${entryId}`);

  } catch (error) {
    console.error('データベースの消去エラー:', error);
    res.status(500).json({ error: '記録の消去に失敗しました' });
  }
});

// 4. 契約者（ユーザー）情報を取得するAPI (GET)
app.get('/api/user', async (req, res) => {
  const { user_id } = req.query;
  if (!user_id) return res.status(400).json({ error: 'user_id が必要です。' });

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [user_id]);

    if (rows.length > 0) {
      res.json(rows[0]);
    } else {
      res.status(404).json({ error: 'ユーザーが見つかりません。' });
    }
  } catch (error) {
    console.error('契約者情報の取得エラー:', error);
    res.status(500).json({ error: 'データの取得に失敗しました' });
  }
});

// 5. 契約者（ユーザー）情報を更新するAPI (PUT)
app.put('/api/user', async (req, res) => {
  const { username, bio, user_id } = req.body;

  if (!username || username.trim() === '') {
    return res.status(400).json({ error: 'ユーザー名は必須です。' });
  }
  if (!user_id) return res.status(400).json({ error: 'user_id が必要です。' });

  try {
    const { avatar } = req.body;
    const query = avatar !== undefined
      ? 'UPDATE users SET username = ?, bio = ?, avatar = ? WHERE id = ?'
      : 'UPDATE users SET username = ?, bio = ? WHERE id = ?';
    const params = avatar !== undefined ? [username, bio, avatar, user_id] : [username, bio, user_id];
    await pool.query(query, params);

    res.json({ message: 'プロフィールを更新しました。' });
  } catch (error) {
    console.error('ユーザー情報の更新エラー:', error);
    res.status(500).json({ error: 'データの更新に失敗しました' });
  }
});

// 6. 新たなる契約（サインアップ）API
app.post('/api/signup', async (req, res) => {
  const { email, username, password, bookTitle } = req.body;

  if (!email || !username || !password || !bookTitle) {
    return res.status(400).json({ error: '必要な項目が入力されていません。' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'このメールアドレスはすでに登録されています。' });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const [result] = await pool.query(
      'INSERT INTO users (email, username, password, book_title) VALUES (?, ?, ?, ?)',
      [email, username, hashedPassword, bookTitle]
    );
    res.json({ id: result.insertId, username, bookTitle });
  } catch (error) {
    console.error('契約エラー:', error);
    res.status(500).json({ error: '契約に失敗した。' });
  }
});

// 7. 契約の再開（ログイン）API
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'メールアドレスまたはパスワードが違います。' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (isMatch) {
      res.json({ id: user.id, username: user.username, bookTitle: user.book_title });
    } else {
      res.status(401).json({ error: 'メールアドレスまたはパスワードが違います。' });
    }
  } catch (error) {
    console.error('召喚エラー:', error);
    res.status(500).json({ error: 'サーバーエラーが発生しました。' });
  }
});

// サーバーの起動
app.listen(port, () => {
  console.log(`サーバーがポート ${port} で起動しました。`);
});
