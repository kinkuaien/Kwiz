#!/usr/bin/env bash
# Full integration suite for two temporary Worker databases on loopback.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v wrangler >/dev/null
command -v lsof >/dev/null
node independent/build.cjs
function run_kwiz_local_suite() (
    set -euo pipefail
    if lsof -nP -iTCP:8799 -sTCP:LISTEN -t >/dev/null; then
        echo "本地测试端口 8799 已占用，请先结束此前的测试服务。" >&2
        exit 1
    fi
    local worker_log pid ready=0 task
    worker_log=$(mktemp "${TMPDIR:-/tmp}/kwiz-worker-test.XXXXXX")
    node scripts/local-cloud.cjs >"$worker_log" 2>&1 &
    pid=$!
    function stop_kwiz_local_suite() {
        kill -TERM "$pid" 2>/dev/null || true
        wait "$pid" || true
        rm -f "$worker_log"
    }
    trap stop_kwiz_local_suite EXIT
    for i in {1..100}; do
        kill -0 "$pid" 2>/dev/null || break
        if grep -q 'Ready on https' "$worker_log"; then ready=1; break; fi
        sleep .4
    done
    if [[ $ready != 1 ]]; then
        echo "未能在回环地址启动本地测试服务。" >&2
        exit 1
    fi
    for task in "$@"; do
        echo "Kwiz $task"
        case "$task" in
            reader) node tests/reader.cjs --all ;;
            device-login|proof) node "tests/$task.cjs" --audit ;;
            *) node "tests/$task.cjs" ;;
        esac
    done
)
# Keep the account fixtures independent. Each group stays below the real service's
# one-minute authentication limit, including the negative cases.
if [[ "${KWIZ_INCLUDE_COURSE:-0}" != 1 ]];then
    run_kwiz_local_suite accounts
    exit 0
fi
run_kwiz_local_suite accounts device-login tablet-cloud
run_kwiz_local_suite independent reader reading-pair proof
