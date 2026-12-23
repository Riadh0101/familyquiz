#!/bin/bash
# Daily backup of the Basira Family Quiz (results, family questions and photos), keeps 14 days.
# Started by /etc/cron.d/familyquiz-backup. The app keeps running, its data is only read.
# How to restore: see notes.md
set -euo pipefail
umask 077
DIR=${BACKUP_DIR:-/root/backups/familyquiz/daily}
CONTAINER=${QUIZ_CONTAINER:-family-quiz}
SNAP=/tmp/quiz-backup.$$
mkdir -p "$DIR"
exec >>"$DIR/backup.log" 2>&1
log() { echo "$(date +'%F %T') $*"; }
FILE="$DIR/familyquiz-$(date +%Y%m%d-%H%M%S).tar.gz"
cleanup() { docker exec "$CONTAINER" rm -rf "$SNAP" >/dev/null 2>&1 || true; rm -f "$FILE.part"; }
trap cleanup EXIT

check=$(docker exec -i "$CONTAINER" python - "$SNAP" <<'PY'
import os, sqlite3, sys
os.mkdir(sys.argv[1])
src = sqlite3.connect("file:/app/data/family-quiz.db?mode=ro", uri=True)
dst = sqlite3.connect(sys.argv[1] + "/family-quiz.db")
src.backup(dst)
print(dst.execute("PRAGMA integrity_check").fetchone()[0])
PY
) || { log "FAILED: no copy of the database"; exit 1; }
[ "$check" = ok ] || { log "FAILED: database check says $check"; exit 1; }

docker exec "$CONTAINER" tar -cz -C "$SNAP" family-quiz.db -C /app/data photos >"$FILE.part" || { log "FAILED: could not write the file"; exit 1; }
tar -tzf "$FILE.part" | grep -qx family-quiz.db || { log "FAILED: the file is not complete"; exit 1; }
mv "$FILE.part" "$FILE"
log "wrote $FILE ($(stat -c %s "$FILE") bytes)"
find "$DIR" -name 'familyquiz-*.tar.gz' -mtime +14 -delete
