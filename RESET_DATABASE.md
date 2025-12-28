# How to Reset the Database on Railway

The database now uses the persistent volume at `/data/data.db` on Railway.

## Step 1: Check the Logs

Go to your Railway deployment logs to verify the database path:
1. Open https://railway.app
2. Go to your project "Poolen Mystery Shot"
3. Click on the service
4. Go to "Deployments" tab
5. Click on the latest deployment
6. Look for these log lines:
   ```
   🗄️  Database path: /data/data.db
   🚂 Running on Railway: true
   ```

If you see `/data/data.db`, the volume is working correctly!

## Step 2: Clear Old Data (3 Options)

### Option A: Delete Through Admin Panel (Easiest)
1. Go to https://poolen-mystery-shot-production.up.railway.app/admin
2. Log in with your admin token
3. Delete all the old test people and shot types using the × button
4. Done!

### Option B: Use Railway CLI
```bash
# Connect to the Railway environment and delete the database file
railway run --service "Poolen Mystery Shot" rm /data/data.db

# Then restart the service (or it will restart automatically)
railway restart --service "Poolen Mystery Shot"
```

### Option C: Through Railway Dashboard
1. Go to https://railway.app
2. Select your project
3. Click on your service
4. Go to "Settings" tab
5. Click "Restart" to restart the service
6. If the database persists, you can:
   - Remove the volume temporarily
   - Redeploy
   - Add the volume back
   - Redeploy again

## Step 3: Start Fresh
After clearing the data, your app will create a fresh database with no test data.

## Troubleshooting

### Database still shows old data?
- Make sure the logs show `/data/data.db` (not `./data.db`)
- Make sure the volume is mounted at `/data`
- Try restarting the service after clearing

### Can't delete via CLI?
- Use Option A (delete through admin panel) - it's the easiest!
- Or use Option C (remove and re-add volume)
