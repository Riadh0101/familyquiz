# Basira Family Quiz: notes

Live address: `QUIZ_HOST` in `.env` (new version since 23/12/2026)

## How to play
- **Together:** open the link on the TV or computer, press "Play together", choose "This is the big screen". Everybody scans the code with a phone, writes a name, picks an animal. Press Start.
- **No TV:** choose "Phones only". Send the invitation or show the code.
- **Alone:** "Play alone" (10 questions) or "Quiz of the day" (7 questions, one try per day, changes at midnight UTC).
- **Keys on the big screen:** right arrow = next, P = pause, F = full screen.
- **Small children:** tick "young child". They get 2 answers instead of 4, or a shorter number scale.

## Points
Right answer 100, plus up to 50 for speed (none in the calm speed). Number: up to 100, plus 50 for the closest. Family vote: 100 for voting like most people. The last question counts double. Winning a live game with 2 or more players gives a trophy. Playing alone does not count for the ranking; the daily quiz does.

## Admin area
`/admin`, with the password `ADMIN_PASSWORD` from `.env`, or from the SuperAdmin portal. Write family questions (photo possible), switch ready questions off, change or delete players. 8 wrong passwords lock the login for a while.

## Questions
Ready questions are text files in `app/bank/`; `README.txt` there explains the format. After a change: run the tests, then put it live. Flags, capitals and sums are made by the app.

## How it is built
- Python, Starlette and uvicorn; SQLite; plain HTML, CSS and JavaScript. Nothing is loaded from other sites.
- `app/main.py` addresses and admin, `rooms.py` live games, `solo.py` alone and daily, `questions.py` question choice, `scoring.py` points, `store.py` database, `static/` pages.
- Running games are in memory: **one process only**, and a restart ends running games. Results are kept.
- Data: volume `familyquiz_quiz_data`: `family-quiz.db` and `photos/`. The old `quiz.db` is still there, not used.
- The container runs as user 10001, not as root. The volume must belong to that user.

## Tests
    python3 -m venv /tmp/fq && /tmp/fq/bin/pip install -r requirements-test.txt
    /tmp/fq/bin/python -m pytest -q tests

## Put a change live
    docker compose build && docker compose up -d
    docker inspect family-quiz --format '{{.State.Health.Status}}'    # must say healthy

## Daily backup
Every night at 02:50 `backup.sh` saves results, family questions and photos to `/root/backups/familyquiz/daily/` and keeps 14 days. It is started by `/etc/cron.d/familyquiz-backup`; look at `backup.log` there to see if it worked. The copies are on this same server, so they do not help if the whole server is lost.

Restore one day (first make a new backup with `./backup.sh`):

    docker compose stop
    V=/var/lib/docker/volumes/familyquiz_quiz_data/_data
    rm -f $V/family-quiz.db-wal $V/family-quiz.db-shm
    tar -xzf /root/backups/familyquiz/daily/FILE.tar.gz -C $V && chown -R 10001 $V
    docker compose start

## Way back to the old version
The server deletes unused images every night, so the old version is kept as a file.

    gunzip -c /root/backups/familyquiz/old-version-image.tar.gz | docker load
    docker tag familyquiz-quiz:before-redesign familyquiz-quiz:latest
    docker compose -p familyquiz --project-directory . -f /root/backups/familyquiz/docker-compose.before.yml up -d --no-build

Old database copy: `/root/backups/familyquiz/quiz-2026-12-23.db`. The old code is in git: commit "New tab icon: question bubble".
