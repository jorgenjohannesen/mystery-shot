# Railway Persistent Storage Setup

## Problem
The database was resetting on every deployment because Railway doesn't persist files between deployments.

## Solution
Add a persistent volume to store the SQLite database.

## Steps to Fix

### 1. Create a Volume in Railway Dashboard

1. Go to your Railway project: https://railway.app
2. Select your project "Poolen Mystery Shot"
3. Click on the "Poolen Mystery Shot" service
4. Go to the **"Settings"** tab
5. Scroll down to **"Volumes"** section
6. Click **"+ New Volume"**
7. Set the **Mount Path** to: `/data`
8. Click **"Add"**

### 2. Deploy the Updated Code

The code has already been updated to use `/data/data.db` on Railway (it automatically detects Railway environment).

### 3. Clean Up Old Data (Optional)

If you want to start fresh and remove the test data:

1. Go to Railway dashboard
2. Go to your service
3. Click on "Deployments" tab
4. Click on the latest deployment
5. Open the deployment shell (if available) or use the Railway CLI:
   ```bash
   railway run rm /data/data.db
   ```
6. Redeploy the service

## How It Works

- **Local development**: Database is stored in `./data.db` (project directory)
- **Railway production**: Database is stored in `/data/data.db` (persistent volume)

The volume persists across deployments, so your data won't be lost when you update the app.
