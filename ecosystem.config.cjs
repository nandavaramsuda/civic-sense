module.exports = {
  apps: [
    {
      name: 'publora-backend',
      cwd: '/Users/nandavaramsudarshanareddy/Downloads/civic-sense/backend',
      script: '/Users/nandavaramsudarshanareddy/Downloads/civic-sense/backend/venv/bin/uvicorn',
      args: 'app.main:app --host 127.0.0.1 --port 8000 --workers 2',
      interpreter: 'none',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        PATH: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
      },
      error_file: '/Users/nandavaramsudarshanareddy/.pm2/logs/publora-error.log',
      out_file:   '/Users/nandavaramsudarshanareddy/.pm2/logs/publora-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
    {
      name: 'publora-tunnel',
      script: '/opt/homebrew/bin/cloudflared',
      args: 'tunnel --config /Users/nandavaramsudarshanareddy/.cloudflared/config.yml run',
      interpreter: 'none',
      autorestart: true,
      watch: false,
      error_file: '/Users/nandavaramsudarshanareddy/.pm2/logs/tunnel-error.log',
      out_file:   '/Users/nandavaramsudarshanareddy/.pm2/logs/tunnel-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
}
