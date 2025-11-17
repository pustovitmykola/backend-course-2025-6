\# Lab 6: Inventory Service



\## Автор

Mykola bc-2025-6



\## Запуск

```powershell

npm install

npm run dev

```



\## Ендпоінти



\- POST /register - Реєстрація пристрою

\- GET /inventory - Список всіх речей

\- GET /inventory/:id - Інформація про річ

\- PUT /inventory/:id - Оновлення речі

\- GET /inventory/:id/photo - Фото речі

\- PUT /inventory/:id/photo - Оновлення фото

\- DELETE /inventory/:id - Видалення речі

\- POST /search - Пошук через форму



\## Документація



Swagger UI: http://localhost:3000/docs



\## HTML Форми



\- RegisterForm: http://localhost:3000/RegisterForm.html

\- SearchForm: http://localhost:3000/SearchForm.html



\## Тестування



Postman колекція: `collection.json`

