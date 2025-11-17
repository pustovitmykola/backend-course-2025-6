const express = require('express');
const { Command } = require('commander');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const program = new Command();

// Налаштування параметрів командного рядка
program
  .requiredOption('-h, --host <host>', 'Server host address')
  .requiredOption('-p, --port <port>', 'Server port')
  .requiredOption('-c, --cache <path>', 'Cache directory path');

program.parse(process.argv);

const options = program.opts();

// Створення директорії для кешу якщо не існує
if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
  console.log(`Created cache directory: ${options.cache}`);
}

const app = express();

// Middleware для парсингу JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Сховище для інвентаря (в пам'яті)
let inventory = {};
let nextId = 1;

// Директорія для завантажених фото
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Налаштування збереження файлів
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({ storage: storage });

// Налаштування Swagger
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Inventory Service API',
      version: '1.0.0',
      description: 'API для системи інвентаризації'
    },
    servers: [
      {
        url: `http://${options.host}:${options.port}`,
        description: 'Development server'
      }
    ]
  },
  apis: ['./main.js']
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Тестовий маршрут
app.get('/', (req, res) => {
  res.send('Inventory Service is running!');
});

// GET /RegisterForm.html - Форма реєстрації
app.get('/RegisterForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'RegisterForm.html'));
});

// GET /SearchForm.html - Форма пошуку
app.get('/SearchForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'SearchForm.html'));
});

/**
 * @swagger
 * /register:
 *   post:
 *     summary: Реєстрація нового пристрою
 *     description: Реєструє новий пристрій через веб форму з можливістю завантаження фото
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - inventory_name
 *             properties:
 *               inventory_name:
 *                 type: string
 *                 description: Назва речі (обов'язково)
 *               description:
 *                 type: string
 *                 description: Опис речі
 *               photo:
 *                 type: string
 *                 format: binary
 *                 description: Фото речі
 *     responses:
 *       201:
 *         description: Пристрій успішно зареєстровано
 *       400:
 *         description: Не вказано обов'язкове поле inventory_name
 */
app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body;

  // Перевірка обов'язкового поля
  if (!inventory_name || inventory_name.trim() === '') {
    return res.status(400).send('Inventory name is required');
  }

  const id = nextId++;
  const item = {
    id: id,
    inventory_name: inventory_name,
    description: description || '',
    photo: req.file ? `/inventory/${id}/photo` : null,
    photoPath: req.file ? req.file.path : null
  };

  inventory[id] = item;
  res.status(201).send(`Item registered successfully with ID: ${id}`);
});

/**
 * @swagger
 * /inventory:
 *   get:
 *     summary: Отримання списку всіх інвентаризованих речей
 *     description: Повертає JSON зі списком всіх речей з ID та посиланнями на фото
 *     responses:
 *       200:
 *         description: Успішно отримано список
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                   inventory_name:
 *                     type: string
 *                   description:
 *                     type: string
 *                   photo:
 *                     type: string
 */
app.get('/inventory', (req, res) => {
  const items = Object.values(inventory).map(item => ({
    id: item.id,
    inventory_name: item.inventory_name,
    description: item.description,
    photo: item.photo
  }));
  res.status(200).json(items);
});

/**
 * @swagger
 * /inventory/{id}:
 *   get:
 *     summary: Отримання інформації про конкретну річ
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID речі
 *     responses:
 *       200:
 *         description: Інформація про річ
 *       404:
 *         description: Річ не знайдена
 */
app.get('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory[id];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  res.status(200).json({
    id: item.id,
    inventory_name: item.inventory_name,
    description: item.description,
    photo: item.photo
  });
});

/**
 * @swagger
 * /inventory/{id}:
 *   put:
 *     summary: Оновлення імені або опису речі
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               inventory_name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Річ оновлена
 *       404:
 *         description: Річ не знайдена
 */
app.put('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory[id];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  const { inventory_name, description } = req.body;

  if (inventory_name !== undefined) {
    item.inventory_name = inventory_name;
  }
  if (description !== undefined) {
    item.description = description;
  }

  res.status(200).json({
    message: 'Item updated successfully',
    item: {
      id: item.id,
      inventory_name: item.inventory_name,
      description: item.description,
      photo: item.photo
    }
  });
});

/**
 * @swagger
 * /inventory/{id}/photo:
 *   get:
 *     summary: Отримання фото речі
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Фото речі
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Річ або фото не знайдена
 */
app.get('/inventory/:id/photo', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory[id];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  if (!item.photoPath || !fs.existsSync(item.photoPath)) {
    return res.status(404).send('Photo not found');
  }

  res.setHeader('Content-Type', 'image/jpeg');
  res.sendFile(path.resolve(item.photoPath));
});

/**
 * @swagger
 * /inventory/{id}/photo:
 *   put:
 *     summary: Оновлення фото речі
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               photo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Фото оновлено
 *       404:
 *         description: Річ не знайдена
 */
app.put('/inventory/:id/photo', upload.single('photo'), (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory[id];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  // Видалення старого фото
  if (item.photoPath && fs.existsSync(item.photoPath)) {
    fs.unlinkSync(item.photoPath);
  }

  // Оновлення шляху до нового фото
  item.photoPath = req.file ? req.file.path : null;
  item.photo = req.file ? `/inventory/${id}/photo` : null;

  res.status(200).json({
    message: 'Photo updated successfully',
    photo: item.photo
  });
});

/**
 * @swagger
 * /inventory/{id}:
 *   delete:
 *     summary: Видалення речі зі списку
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Річ видалена
 *       404:
 *         description: Річ не знайдена
 */
app.delete('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory[id];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  // Видалення фото якщо існує
  if (item.photoPath && fs.existsSync(item.photoPath)) {
    fs.unlinkSync(item.photoPath);
  }

  delete inventory[id];
  res.status(200).send('Item deleted successfully');
});

/**
 * @swagger
 * /search:
 *   post:
 *     summary: Пошук пристрою за ID через форму
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             required:
 *               - id
 *             properties:
 *               id:
 *                 type: string
 *               includePhoto:
 *                 type: string
 *     responses:
 *       200:
 *         description: Річ знайдена
 *       404:
 *         description: Річ не знайдена
 */
app.post('/search', (req, res) => {
  const { id, includePhoto } = req.body;
  const itemId = parseInt(id);
  const item = inventory[itemId];

  if (!item) {
    return res.status(404).send('Item not found');
  }

  let response = {
    id: item.id,
    inventory_name: item.inventory_name,
    description: item.description
  };

  // Якщо прапорець включений, додаємо посилання на фото до опису
  if (includePhoto && item.photo) {
    response.description += ` Photo: ${item.photo}`;
  }

  res.status(200).json(response);
});

// Обробка неправильних методів
app.use((req, res) => {
  res.status(405).send('Method Not Allowed');
});

// Запуск сервера
app.listen(options.port, options.host, () => {
  console.log(`Server running on http://${options.host}:${options.port}`);
  console.log(`Swagger docs available at http://${options.host}:${options.port}/docs`);
});