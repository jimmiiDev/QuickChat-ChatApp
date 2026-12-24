# QuickChat

Real-time one-to-one chat app built with React, Express, MongoDB and Socket.IO.

**Live site:** https://quick-chat-chat-app.vercel.app

## Features

- Sign up and log in with JWT authentication and hashed passwords
- Instant message delivery over Socket.IO
- Online status and unread message counts
- Image sharing, stored on Cloudinary
- User search and editable profiles

## Tech stack

| Part | Tools |
|:--|:--|
| Client | React, Vite, Tailwind CSS, React Router, Axios |
| Server | Node.js, Express, Socket.IO, JWT, bcryptjs |
| Data | MongoDB with Mongoose, Cloudinary for images |

## Run it locally

You need Node.js, a MongoDB database and a Cloudinary account.

```bash
git clone https://github.com/jimmiiDev/QuickChat-ChatApp.git
cd QuickChat-ChatApp
```

Create `server/.env`:

```env
MONGODB_URI=your_mongodb_uri_without_database_name
JWT_SECRET=your_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
PORT=5000
```

Create `client/.env`:

```env
VITE_BACKEND_URL=http://localhost:5000
```

Start the server and the client in two terminals:

```bash
cd server && npm install && npm run server
```

```bash
cd client && npm install && npm run dev
```

## Tests

`cd server && npm test` checks login, sockets and messages with a stubbed database, so you don't need MongoDB.

## API

Protected routes expect the JWT in a `token` header.

| Method | Route | Purpose | Protected |
|:--|:--|:--|:--|
| POST | `/api/auth/signup` | Create an account | No |
| POST | `/api/auth/login` | Log in | No |
| GET | `/api/auth/check` | Get the current user | Yes |
| PUT | `/api/auth/update-profile` | Update the profile | Yes |
| GET | `/api/messages/users` | List users and unread counts | Yes |
| GET | `/api/messages/:id` | Get the conversation with a user | Yes |
| POST | `/api/messages/send/:id` | Send text or an image | Yes |
| PUT | `/api/messages/mark/:id` | Mark a message as seen | Yes |
