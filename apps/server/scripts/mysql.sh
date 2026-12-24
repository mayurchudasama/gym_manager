#!/bin/sh
# Runs the MySQL server that lives in this folder (vendor/mysql), with its data in data/mysql.
# Listens on 127.0.0.1:3307 only (3306 is left for any other MySQL on this computer).
#
#   sh scripts/mysql.sh init    first time: creates the data folder, the gym_manager databases' user and .env
#   sh scripts/mysql.sh start   runs MySQL in the foreground (Ctrl+C or `stop` to end)
#   sh scripts/mysql.sh stop
#   sh scripts/mysql.sh shell   opens the mysql command line as the server's user
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
BASE="$ROOT/vendor/mysql"
DATA="$ROOT/data/mysql"
SOCK="$ROOT/data/mysql.sock"
PORT=3307

if [ ! -x "$BASE/bin/mysqld" ]; then
  echo "MySQL is not in $BASE. Download the macOS archive from https://dev.mysql.com/downloads/mysql/ and unpack it there." >&2
  exit 1
fi

mysqld() {
  "$BASE/bin/mysqld" --no-defaults --basedir="$BASE" --datadir="$DATA" --socket="$SOCK" --port="$PORT" \
    --bind-address=127.0.0.1 --mysqlx=OFF --pid-file="$ROOT/data/mysql.pid" \
    --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --default-time-zone=+00:00 "$@"
}

root_sql() {
  "$BASE/bin/mysql" --no-defaults --socket="$SOCK" -uroot ${ROOT_PASSWORD:+-p"$ROOT_PASSWORD"} -e "$1"
}

case "${1:-}" in
  init)
    if [ -d "$DATA" ]; then echo "Already set up ($DATA exists)."; exit 0; fi
    mkdir -p "$ROOT/data"
    mysqld --initialize-insecure --log-error="$ROOT/data/mysql-init.log"
    mysqld --log-error="$ROOT/data/mysql.log" &
    for _ in $(seq 1 60); do [ -S "$SOCK" ] && break; sleep 1; done
    PASS=$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)
    ROOT_PW=$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)
    # The server's user can only reach the gym_manager databases (the main one and one per gym).
    root_sql "CREATE USER 'gymserver'@'127.0.0.1' IDENTIFIED BY '$PASS';
      CREATE USER 'gymserver'@'localhost' IDENTIFIED BY '$PASS';
      GRANT ALL PRIVILEGES ON \`gym\\_manager%\`.* TO 'gymserver'@'127.0.0.1';
      GRANT ALL PRIVILEGES ON \`gym\\_manager%\`.* TO 'gymserver'@'localhost';
      ALTER USER 'root'@'localhost' IDENTIFIED BY '$ROOT_PW';"
    umask 077
    printf 'MYSQL_URL=mysql://gymserver:%s@127.0.0.1:%s/gym_manager?socket=%s\nMYSQL_ROOT_PASSWORD=%s\n' "$PASS" "$PORT" "$SOCK" "$ROOT_PW" > "$ROOT/.env"
    "$BASE/bin/mysqladmin" --no-defaults --socket="$SOCK" -uroot -p"$ROOT_PW" shutdown 2>/dev/null
    wait
    echo "MySQL is set up. Passwords are in $ROOT/.env (keep that file private)."
    ;;
  start)
    [ -d "$DATA" ] || { echo "Run: sh scripts/mysql.sh init" >&2; exit 1; }
    echo "MySQL on 127.0.0.1:$PORT (log: data/mysql.log)"
    exec "$BASE/bin/mysqld" --no-defaults --basedir="$BASE" --datadir="$DATA" --socket="$SOCK" --port="$PORT" \
      --bind-address=127.0.0.1 --mysqlx=OFF --pid-file="$ROOT/data/mysql.pid" \
      --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --default-time-zone=+00:00 \
      --log-error="$ROOT/data/mysql.log"
    ;;
  stop)
    ROOT_PASSWORD=$(sed -n 's/^MYSQL_ROOT_PASSWORD=//p' "$ROOT/.env")
    "$BASE/bin/mysqladmin" --no-defaults --socket="$SOCK" -uroot -p"$ROOT_PASSWORD" shutdown 2>/dev/null && echo "MySQL stopped."
    ;;
  shell)
    URL=$(sed -n 's/^MYSQL_URL=//p' "$ROOT/.env")
    PASS=$(printf '%s' "$URL" | sed 's|mysql://gymserver:\([^@]*\)@.*|\1|')
    exec "$BASE/bin/mysql" --no-defaults --socket="$SOCK" -ugymserver -p"$PASS" gym_manager
    ;;
  *)
    sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
