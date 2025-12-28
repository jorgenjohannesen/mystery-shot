# 🍺 Mystery Shot Web App

A real-time web application for anonymous shot submissions with display, sender, and admin interfaces.

## Features

- **Anonymous Submissions**: Send shots anonymously or with your name
- **Real-time Updates**: WebSocket-based live updates across all displays
- **Interactive Display**: Guess who sent the shot with instant feedback
- **Admin Panel**: Manage people, shot types, and control the queue
- **Audio Notifications**: Sound alerts when new shots arrive
- **Payment Integration**: Configurable Vipps payment reminder

## Tech Stack

- **Runtime**: Bun
- **Backend**: Hono + native Bun WebSocket
- **Frontend**: React (via CDN) + TailwindCSS
- **Storage**: SQLite (Bun's built-in `bun:sqlite`)
- **Hosting**: Optimized for Railway

## Project Structure

```
mystery-shot/
├── server.ts           # Main Hono server + WebSocket
├── db.ts              # SQLite setup & queries
├── public/
│   ├── index.html     # Sender UI
│   ├── display.html   # Display UI
│   └── admin.html     # Admin UI
├── package.json
├── .env
└── README.md
```

## Setup

### Prerequisites

- [Bun](https://bun.sh) installed on your system

### Installation

1. Clone or download this project:
   ```bash
   cd mystery-shot
   ```

2. Install dependencies:
   ```bash
   bun install
   ```

3. Configure environment variables in `.env`:
   ```bash
   PORT=3000
   ADMIN_TOKEN=your-secure-token-here
   VIPPS_STRING=Vipps 12345 - Melding: MysteryShot
   DATABASE_PATH=./data.db
   ```

4. Start the server:
   ```bash
   bun run start
   ```

5. Open in your browser:
   - Sender: http://localhost:3000
   - Display: http://localhost:3000/display
   - Admin: http://localhost:3000/admin

## Usage

### Sender Interface (`/`)

1. Select sender (optional, can remain anonymous)
2. Select receiver (required)
3. Select shot type (required)
4. Submit and see Vipps payment reminder
5. View current queue position

### Display Interface (`/display`)

1. Click "Start Display" to enable audio
2. Waits for admin to trigger next shot
3. Shows receiver name and shot type
4. Grid of person buttons to guess sender
5. Audio notification on new shots
6. Visual feedback (green/red) on guess result

### Admin Interface (`/admin`)

1. Login with admin token
2. Add people and shot types
3. View and manage shot queue
4. Click "Next Shot" to activate the next queued shot
5. Update Vipps payment string
6. See queue status and timestamps

## How It Works

1. **Submit Shot**: User submits via sender interface → Added to queue → All displays notified
2. **Admin Control**: Admin clicks "Next Shot" → Oldest shot becomes active → Displays show guess UI
3. **Guess**: Display user clicks a person → Correct/incorrect shown → Shot resolved → Ready for next

## Game Rules

- **Correct Guess**: Sender drinks the shot
- **Wrong Guess**: Receiver drinks the shot
- **Anonymous Shots**: Add extra mystery - wrong guess guaranteed!

## Deployment to Railway

### Option 1: GitHub Deploy

1. Push code to GitHub
2. Connect GitHub repo to Railway
3. Railway auto-detects Bun
4. Add environment variables in Railway dashboard:
   - `ADMIN_TOKEN`
   - `VIPPS_STRING`
5. Deploy automatically

### Option 2: CLI Deploy

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize
railway init

# Deploy
railway up

# Get public URL
railway domain
```

### Environment Variables on Railway

Set these in the Railway dashboard:
- `PORT` (optional, Railway sets automatically)
- `ADMIN_TOKEN` (required)
- `VIPPS_STRING` (required)
- `DATABASE_PATH` (optional, defaults to `./data.db`)

## Development

Run in development mode with auto-reload:

```bash
bun run dev
```

## API Endpoints

### Public Endpoints

- `GET /api/initial` - Get initial data (options, queue, vipps string)
- `POST /api/send` - Submit a new shot

### Admin Endpoints (require token)

- `POST /api/admin/options` - Add person or shot type
- `POST /api/admin/settings` - Update Vipps string
- `POST /api/admin/next` - Activate next shot in queue

### WebSocket Endpoint

- `WS /ws` - Real-time bidirectional communication

## WebSocket Messages

### Client → Server

```typescript
{ type: "register_display" }
{ type: "submit_guess", shotId: string, guessedOptionId: string }
{ type: "admin_next", token: string }
```

### Server → Client

```typescript
{ type: "queue_update", queue: Shot[] }
{ type: "new_shot_notification", shot: {...} }
{ type: "next_shot", shot: Shot }
{ type: "guess_result", shot: Shot, correct: boolean }
{ type: "options_update", options: Option[] }
```

## Security Features

- Rate limiting (10 requests/IP/minute)
- Admin token authentication
- Input sanitization via Hono validators
- CORS enabled for Railway domain

## Troubleshooting

### WebSocket connection fails

- Check that WebSocket URL protocol matches (ws:// for http://, wss:// for https://)
- Verify firewall/proxy settings allow WebSocket connections
- Railway automatically handles WebSocket upgrades

### Display not receiving updates

- Ensure display clicked "Start Display" to enable audio and WebSocket
- Check browser console for connection errors
- Verify server is running and accessible

### Database issues

- Delete `data.db` to reset database
- Check file permissions for database directory
- Ensure `DATABASE_PATH` is writable

## License

MIT

## Credits

Built with Bun, Hono, React, and TailwindCSS for maximum party fun! 🎉
