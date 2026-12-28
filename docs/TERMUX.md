# Run AniLog on Android with Termux

AniLog can run locally on an Android device using Termux. The web server binds to `127.0.0.1` by default, so it is reachable from a browser on the same device without exposing it to your Wi-Fi network.

## Install

1. Install Termux from [F-Droid](https://f-droid.org/packages/com.termux/) or the official Termux GitHub releases. Do not mix Termux apps installed from different sources.
2. Open Termux and install Python and Git:

   ```sh
   pkg update
   pkg install python git
   ```

3. Clone AniLog and install its Python dependencies in a virtual environment:

   ```sh
   git clone https://github.com/BuNny267/anilog.git
   cd anilog
   python -m venv .venv
   source .venv/bin/activate
   python -m pip install --upgrade pip
   python -m pip install -r requirements.txt
   ```

4. Start the server:

   ```sh
   python main.py
   ```

5. On the same device, visit <http://127.0.0.1:5000> in your browser. Keep Termux running while using AniLog.

## Keep AniLog available

Android may suspend Termux to save battery. Disable battery optimization for Termux in Android's app settings if you want longer sessions. Termux's optional `termux-wake-lock` command keeps the device awake and uses more battery; release it with `termux-wake-unlock`.

To start AniLog again, open Termux, go to the repository, activate the virtual environment, and run the app:

```sh
cd ~/anilog
source .venv/bin/activate
python main.py
```

## Configuration and data

The default server address is private to the device. Leave `ANILOG_HOST` unset for normal use. Setting it to `0.0.0.0` allows other devices on the network to connect; only do this on a trusted network, never enable Flask debug mode on an exposed interface, and set a strong `SECRET_KEY`.

The SQLite database and generated session key are stored in the repository's `data/` directory. Keep this directory when updating AniLog. Optional SMTP configuration is in `.env.example`; email is only needed for email verification and password-reset flows. AniLog generates `data/secret.key` if `SECRET_KEY` is not set. Keep that key safe and stable so existing sessions remain valid.

Supported environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `SECRET_KEY` | Generated in `data/secret.key` | Flask session signing key |
| `ANILOG_HOST` | `127.0.0.1` | Address to bind the local web server |
| `PORT` | `5000` | Web server port |
| `ANILOG_DEBUG` | `0` | Local development debugging; keep disabled for normal use |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` | Empty / `587` | Optional email delivery |

## Back up your list

Stop AniLog before making a backup. Python includes SQLite's online backup API:

```sh
python -c 'import sqlite3; source=sqlite3.connect("data/anime.db"); target=sqlite3.connect("anilog-backup.db"); source.backup(target); target.close(); source.close()'
```

To copy the backup into Android shared storage, run `termux-setup-storage` once and grant access, then copy it to Downloads:

```sh
cp anilog-backup.db ~/storage/shared/Download/
```

The backup contains account details and watch history; store it somewhere private.
