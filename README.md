# AniLog

AniLog is a personal anime tracker built with Flask, SQLite, and the AniList GraphQL API. Track what you are watching, organize your library, and review your progress in a responsive web app.

## Features
- Discover trending, seasonal, popular, upcoming, and currently airing anime.
- Search AniList and explore detailed anime pages.
- Track status, episode progress, notes, favorites, and rewatches.
- Filter and sort your library; view activity, schedules, and statistics.
- Create private collections from titles in your library.
- Customize appearance, privacy, and tracking defaults.
- Import and export your library and collections as JSON.
- Cache static assets and selected API responses for limited offline use.

## Quick start

Requires Python 3.10 or later.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py
```

On Windows PowerShell, activate the environment with `.venv\Scripts\Activate.ps1`. Open <http://127.0.0.1:5000> after the server starts. The first account you register is an administrator.

## Android with Termux

See the complete [Termux setup, configuration, and backup guide](docs/TERMUX.md). It includes Android prerequisites, dependency installation, startup, and persistent data guidance.

## Configuration and data

The app listens on `127.0.0.1` by default. Supported environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | Generated in `data/secret.key` | Flask session signing key |
| `ANILOG_HOST` | `127.0.0.1` | HTTP bind address |
| `PORT` | `5000` | HTTP port |
| `ANILOG_DEBUG` | Disabled | Local development debugging |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` | Empty / `587` | Optional email delivery |

Email settings are only needed for email verification and password resets. Copy `.env.example` to `.env` to configure them. Keep `.env`, the `data/` directory, and database backups private. Keep `data/secret.key` stable so existing sessions remain valid. Do not expose Flask debug mode to an untrusted network.

## Technology and data source

Flask and SQLite power the app; the interface uses vanilla JavaScript and CSS. Anime data comes from [AniList](https://anilist.co). AniLog is not affiliated with AniList or MyAnimeList.
